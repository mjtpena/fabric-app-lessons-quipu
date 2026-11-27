import { useMemo } from 'react';

import { useThemeColors } from '@x10/shared/ui';

import { FACTOR_COLORS, FACTOR_LABELS } from '../domain/config';
import { computeRepeats, quarterKey } from '../domain/rules';
import {
  FACTOR_KINDS,
  type ActionItem,
  type ContributingFactor,
  type FactorKind,
  type Incident,
  type Lesson,
} from '../model';

export type QuipuLens = 'factor' | 'severity' | 'system' | 'lesson' | 'quarter';

export interface QuipuSceneProps {
  incidents: Incident[];
  factors: ContributingFactor[];
  lessons: Lesson[];
  actions: ActionItem[];
  lens: QuipuLens;
  focusedIncidentId: string | null;
  onSelectIncident: (id: string | null) => void;
  nowIso: string;
}

interface KnotNode {
  key: string;
  incident: Incident;
  factor: FactorKind;
  x: number;
  y: number;
  hasAdoptedLesson: boolean;
  isRepeated: boolean;
  actions: ActionItem[];
  overdueActions: number;
}

export function QuipuScene({
  incidents,
  factors,
  lessons,
  actions,
  lens,
  focusedIncidentId,
  onSelectIncident,
  nowIso,
}: QuipuSceneProps) {
  const colors = useThemeColors();
  const isDark = colors.dark;
  const nowMs = Date.parse(nowIso);

  const { knots, repeatArcs, quarterTicks, minMs, maxMs } = useMemo(() => {
    const incById = new Map(incidents.map((i) => [i.id, i]));
    const adoptedByInc = new Set(lessons.filter((l) => l.status === 'adopted').map((l) => l.incidentId));
    const actionsByInc = new Map<string, ActionItem[]>();
    for (const a of actions) {
      const list = actionsByInc.get(a.incidentId) ?? [];
      list.push(a);
      actionsByInc.set(a.incidentId, list);
    }

    const repeats = computeRepeats(incidents, factors);
    const times = incidents.map((i) => Date.parse(i.on)).filter((t) => Number.isFinite(t));
    const minT = times.length > 0 ? Math.min(...times) : nowMs - 365 * 86_400_000;
    const maxT = times.length > 0 ? Math.max(...times) : nowMs;
    const span = Math.max(86_400_000, maxT - minT);

    const cordStartX = 112;
    const cordGap = 104;
    const topY = 108;
    const bottomY = 548;

    const factorIndex = new Map<FactorKind, number>(FACTOR_KINDS.map((f, idx) => [f, idx]));
    const knotList: KnotNode[] = [];
    const knotLookup = new Map<string, KnotNode>();

    for (const f of factors) {
      const inc = incById.get(f.incidentId);
      if (!inc) continue;
      const col = factorIndex.get(f.factor) ?? 0;
      const x = cordStartX + col * cordGap;
      const ratio = (Date.parse(inc.on) - minT) / span;
      const y = topY + ratio * (bottomY - topY);
      const incActions = actionsByInc.get(inc.id) ?? [];
      const overdue = incActions.filter((a) => a.status === 'open' && Date.parse(a.dueOn) < nowMs).length;

      const node: KnotNode = {
        key: `${inc.id}::${f.factor}`,
        incident: inc,
        factor: f.factor,
        x,
        y,
        hasAdoptedLesson: adoptedByInc.has(inc.id),
        isRepeated: repeats.repeatedIncidentIds.has(inc.id),
        actions: incActions,
        overdueActions: overdue,
      };
      knotList.push(node);
      knotLookup.set(node.key, node);
    }

    const arcs: { key: string; x: number; y1: number; y2: number; factor: FactorKind; system: string }[] = [];
    for (const edge of repeats.edges) {
      const n1 = knotLookup.get(`${edge.earlierIncidentId}::${edge.factor}`);
      const n2 = knotLookup.get(`${edge.laterIncidentId}::${edge.factor}`);
      if (n1 && n2) {
        arcs.push({
          key: `${edge.earlierIncidentId}-${edge.laterIncidentId}-${edge.factor}`,
          x: n1.x,
          y1: n1.y,
          y2: n2.y,
          factor: edge.factor,
          system: edge.system,
        });
      }
    }

    const ticks: { id: string; label: string; y: number }[] = [];
    const seenQ = new Set<string>();
    const sortedInc = [...incidents].sort((a, b) => Date.parse(a.on) - Date.parse(b.on));
    for (const inc of sortedInc) {
      const q = quarterKey(inc.on);
      if (!seenQ.has(q)) {
        seenQ.add(q);
        const ratio = (Date.parse(inc.on) - minT) / span;
        ticks.push({ id: q, label: q.slice(5), y: topY + ratio * (bottomY - topY) });
      }
    }

    return { knots: knotList, repeatArcs: arcs, quarterTicks: ticks, minMs: minT, maxMs: maxT };
  }, [incidents, factors, lessons, actions, nowMs]);

  const latestQuarter = useMemo(() => {
    const sorted = [...incidents].sort((a, b) => Date.parse(b.on) - Date.parse(a.on));
    return sorted[0] ? quarterKey(sorted[0].on) : '';
  }, [incidents]);

  const knotOpacity = (k: KnotNode): number => {
    if (focusedIncidentId && k.incident.id !== focusedIncidentId) return 0.28;
    if (lens === 'severity') return k.incident.severity <= 2 ? 1 : 0.3;
    if (lens === 'lesson') return k.hasAdoptedLesson ? 1 : 0.85;
    if (lens === 'system') return k.isRepeated ? 1 : 0.35;
    if (lens === 'quarter') return quarterKey(k.incident.on) === latestQuarter ? 1 : 0.3;
    return 1;
  };

  const bgTop = isDark ? '#18141c' : '#f7f4f0';
  const bgBottom = isDark ? '#110e15' : '#ede7df';
  const dowelLight = isDark ? '#6f5542' : '#9c785c';
  const dowelDark = isDark ? '#3e2d22' : '#654935';
  const mainCordColor = isDark ? '#b59d88' : '#7d6654';
  const labelColor = isDark ? '#d8cedb' : '#3a303d';
  const mutedColor = isDark ? '#8e8294' : '#74687a';
  const glowColor = isDark ? '#e6b873' : '#b87a2e';

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
      style={{ background: `linear-gradient(180deg, ${bgTop} 0%, ${bgBottom} 100%)` }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelectIncident(null);
      }}
    >
      <svg
        role="img"
        aria-label="Lessons Quipu knotted-cord chronicle"
        viewBox="0 0 1040 610"
        className="h-full max-h-[680px] w-full max-w-[1100px]"
        data-testid="quipu-svg"
      >
        <defs>
          <linearGradient id="dowel-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={dowelLight} />
            <stop offset="55%" stopColor={dowelDark} />
            <stop offset="100%" stopColor={isDark ? '#251b14' : '#4a3425'} />
          </linearGradient>
          <linearGradient id="raking-light" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor={isDark ? '#d8b4e2' : '#ffffff'} stopOpacity={isDark ? '0.07' : '0.45'} />
            <stop offset="60%" stopColor={isDark ? '#d8b4e2' : '#ffffff'} stopOpacity="0" />
          </linearGradient>
          <filter id="knot-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="cord-shadow" x="-30%" y="-10%" width="180%" height="120%">
            <feDropShadow dx="3" dy="4" stdDeviation="2.5" floodColor="#000000" floodOpacity={isDark ? '0.45' : '0.16'} />
          </filter>
        </defs>

        {/* Raking winter light wash */}
        <rect x="0" y="0" width="1040" height="610" fill="url(#raking-light)" pointerEvents="none" />

        {/* Quarter time scale on left */}
        {quarterTicks.map((t) => (
          <g key={t.id} opacity="0.65">
            <line
              x1="44"
              y1={t.y}
              x2="995"
              y2={t.y}
              stroke={mutedColor}
              strokeWidth="0.6"
              strokeDasharray="3 6"
            />
            <text
              x="22"
              y={t.y + 4}
              fill={mutedColor}
              fontSize="11"
              fontFamily="var(--font-mono, monospace)"
            >
              {t.label}
            </text>
          </g>
        ))}

        {/* Wooden dowel at top */}
        <g filter="url(#cord-shadow)">
          <rect x="46" y="28" width="948" height="16" rx="8" fill="url(#dowel-grad)" />
          <circle cx="52" cy="36" r="5" fill={dowelDark} opacity="0.6" />
          <circle cx="988" cy="36" r="5" fill={dowelDark} opacity="0.6" />
        </g>

        {/* Horizontal braided main cord */}
        <path
          d="M 64 56 Q 520 66 976 56"
          fill="none"
          stroke={mainCordColor}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M 64 56 Q 520 66 976 56"
          fill="none"
          stroke={isDark ? '#e8d7c5' : '#f4ebe1'}
          strokeWidth="1.2"
          strokeDasharray="6 6"
          opacity="0.55"
        />

        {/* Nine pendant cords */}
        {FACTOR_KINDS.map((factor, idx) => {
          const x = 112 + idx * 104;
          const cordColor = isDark ? FACTOR_COLORS[factor].dark : FACTOR_COLORS[factor].light;
          const cordCount = knots.filter((k) => k.factor === factor).length;

          return (
            <g key={factor} data-testid={`cord-${factor}`}>
              {/* Top hitch loop around dowel */}
              <path
                d={`M ${x - 4} 42 L ${x - 2} 62 M ${x + 4} 42 L ${x + 2} 62`}
                stroke={cordColor}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Main twisted pendant cord */}
              <line
                x1={x}
                y1="62"
                x2={x}
                y2="562"
                stroke={cordColor}
                strokeWidth="3.2"
                strokeLinecap="round"
                filter="url(#cord-shadow)"
              />
              <line
                x1={x}
                y1="62"
                x2={x}
                y2="562"
                stroke={isDark ? '#ffffff' : '#000000'}
                strokeOpacity="0.14"
                strokeWidth="1"
                strokeDasharray="4 5"
              />
              {/* Tassel end */}
              <path
                d={`M ${x} 562 L ${x - 4} 574 M ${x} 562 L ${x} 576 M ${x} 562 L ${x + 4} 574`}
                stroke={cordColor}
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.75"
              />
              {/* Factor header label */}
              <text
                x={x}
                y="84"
                textAnchor="middle"
                fill={labelColor}
                fontSize="11"
                fontWeight="600"
              >
                {FACTOR_LABELS[factor]}
              </text>
              <text
                x={x}
                y="592"
                textAnchor="middle"
                fill={mutedColor}
                fontSize="10"
                fontFamily="var(--font-mono, monospace)"
              >
                {cordCount}
              </text>
            </g>
          );
        })}

        {/* Faint repeat loops joining repeated (system, factor) knots */}
        {repeatArcs.map((arc) => {
          const cordColor = isDark ? FACTOR_COLORS[arc.factor].dark : FACTOR_COLORS[arc.factor].light;
          const bulge = Math.min(44, 18 + Math.abs(arc.y2 - arc.y1) * 0.14);
          return (
            <path
              key={arc.key}
              d={`M ${arc.x} ${arc.y1} C ${arc.x - bulge} ${arc.y1 + 10}, ${arc.x - bulge} ${arc.y2 - 10}, ${arc.x} ${arc.y2}`}
              fill="none"
              stroke={cordColor}
              strokeWidth="1.6"
              strokeDasharray="4 3"
              opacity={lens === 'system' || lens === 'factor' ? 0.72 : 0.25}
              data-testid={`repeat-loop-${arc.factor}`}
            >
              <title>{`Repeat: ${arc.system} · ${FACTOR_LABELS[arc.factor]}`}</title>
            </path>
          );
        })}

        {/* Incident knots & subsidiary action cords */}
        {knots.map((k) => {
          const cordColor = isDark ? FACTOR_COLORS[k.factor].dark : FACTOR_COLORS[k.factor].light;
          const isFocused = focusedIncidentId === k.incident.id;
          const opacity = knotOpacity(k);
          const turns = 5 - k.incident.severity; // Sev 1 -> 4 turns, Sev 4 -> 1 turn
          const knotH = 6 + turns * 4.5;
          const knotW = 9 + turns * 1.4;

          return (
            <g
              key={k.key}
              transform={`translate(${k.x}, ${k.y})`}
              opacity={opacity}
              className="cursor-pointer transition-opacity duration-200"
              role="button"
              tabIndex={0}
              aria-label={`${k.incident.title}, Severity ${k.incident.severity}, ${FACTOR_LABELS[k.factor]}`}
              data-testid={`knot-${k.incident.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectIncident(isFocused ? null : k.incident.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectIncident(isFocused ? null : k.incident.id);
                }
              }}
            >
              {/* Adopted lesson glow halo */}
              {k.hasAdoptedLesson && (
                <ellipse
                  cx="0"
                  cy="0"
                  rx={knotW + 4}
                  ry={knotH / 2 + 4}
                  fill={glowColor}
                  opacity={isFocused ? 0.55 : 0.28}
                  filter="url(#knot-glow)"
                />
              )}

              {/* Focus ring */}
              {isFocused && (
                <ellipse
                  cx="0"
                  cy="0"
                  rx={knotW + 7}
                  ry={knotH / 2 + 7}
                  fill="none"
                  stroke={glowColor}
                  strokeWidth="2"
                />
              )}

              {/* Subsidiary action cords branching right */}
              {k.actions.slice(0, 3).map((act, aIdx) => {
                const isOverdue = act.status === 'open' && Date.parse(act.dueOn) < nowMs;
                const dy = (aIdx - 1) * 5;
                const len = isOverdue ? 24 : 15;
                return (
                  <g key={act.id}>
                    <line
                      x1={knotW / 2}
                      y1={dy}
                      x2={knotW / 2 + len}
                      y2={dy + (isOverdue ? 4 : 0)}
                      stroke={isOverdue ? glowColor : cordColor}
                      strokeWidth={isOverdue ? '1.6' : '1.1'}
                      strokeDasharray={isOverdue ? '3 2' : undefined}
                      opacity={act.status === 'done' ? 0.45 : 0.9}
                    />
                    {act.status === 'done' ? (
                      <circle cx={knotW / 2 + len} cy={dy} r="2" fill={cordColor} opacity="0.7" />
                    ) : isOverdue ? (
                      /* Untied frayed end for open overdue action */
                      <path
                        d={`M ${knotW / 2 + len} ${dy + 4} l 5 -2 M ${knotW / 2 + len} ${dy + 4} l 5 2`}
                        stroke={glowColor}
                        strokeWidth="1.2"
                      />
                    ) : null}
                  </g>
                );
              })}

              {/* Knot body (multi-turn bands encoding severity) */}
              <rect
                x={-knotW / 2}
                y={-knotH / 2}
                width={knotW}
                height={knotH}
                rx={knotW / 2.4}
                fill={k.hasAdoptedLesson ? cordColor : isDark ? '#4a424d' : '#9c929f'}
                stroke={isFocused ? glowColor : isDark ? '#1a151e' : '#ffffff'}
                strokeWidth="1.2"
              />

              {/* Individual cord turns inside the knot */}
              {Array.from({ length: turns }).map((_, tIdx) => {
                const ty = -knotH / 2 + ((tIdx + 1) * knotH) / (turns + 1);
                return (
                  <line
                    key={tIdx}
                    x1={-knotW / 2 + 1.5}
                    y1={ty}
                    x2={knotW / 2 - 1.5}
                    y2={ty}
                    stroke={k.hasAdoptedLesson ? glowColor : mutedColor}
                    strokeWidth="1"
                    opacity="0.75"
                  />
                );
              })}

              {/* Loose untucked strand if no adopted lesson */}
              {!k.hasAdoptedLesson && (
                <path
                  d={`M ${-knotW / 2} ${knotH / 2 - 2} q -6 5 -10 2`}
                  fill="none"
                  stroke={mutedColor}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              )}

              <title>
                {`${k.incident.title} · Sev ${k.incident.severity} · ${k.incident.system} · ${k.hasAdoptedLesson ? 'Lesson adopted' : 'No adopted lesson'}`}
              </title>
            </g>
          );
        })}

        {/* Date span caption */}
        <text
          x="990"
          y="594"
          textAnchor="end"
          fill={mutedColor}
          fontSize="10"
          fontFamily="var(--font-mono, monospace)"
        >
          {`${new Date(minMs).toISOString().slice(0, 10)} – ${new Date(maxMs).toISOString().slice(0, 10)}`}
        </text>
      </svg>
    </div>
  );
}
