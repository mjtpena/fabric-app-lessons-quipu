import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  EmptyState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type TodayItem,
} from '@x10/shared/ui';

import { FACTOR_LABELS, SEVERITY_LABELS } from '../domain/config';
import { loadQuipuData } from '../domain/quipu';
import {
  computeActionClosure,
  computeLessonFreshness,
  computeRepeats,
  findUnlearnedIncidents,
} from '../domain/rules';
import type { Schema } from '../model';
import { QuipuScene, type QuipuLens } from '../quipu/QuipuScene';

const LENSES: { value: QuipuLens; label: string }[] = [
  { value: 'factor', label: 'Factor' },
  { value: 'severity', label: 'Severity' },
  { value: 'system', label: 'System' },
  { value: 'lesson', label: 'Lesson status' },
  { value: 'quarter', label: 'Quarter' },
];

const ROLES: { value: 'lead' | 'owner'; label: string }[] = [
  { value: 'lead', label: 'Reliability lead' },
  { value: 'owner', label: 'Incident owner' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<QuipuLens>('factor');
  const [role, setRole] = useState<'lead' | 'owner'>(me.isAdmin ? 'lead' : 'owner');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const load = useCallback(() => loadQuipuData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const nowIso = useMemo(() => new Date().toISOString(), []);

  useHotkeys({
    '1': () => setLens('factor'),
    '2': () => setLens('severity'),
    '3': () => setLens('system'),
    '4': () => setLens('lesson'),
    '5': () => setLens('quarter'),
    v: () => setRole((r) => (r === 'lead' ? 'owner' : 'lead')),
    Escape: () => setFocusedId(null),
  });

  const data = state.data;

  const filteredData = useMemo(() => {
    if (!data) return null;
    if (role === 'owner') {
      const owned = data.incidents.filter((i) => i.ownerSub === me.sub);
      const incidents = owned.length > 0 ? owned : data.incidents.slice(0, 12);
      const ids = new Set(incidents.map((i) => i.id));
      return {
        incidents,
        factors: data.factors.filter((f) => ids.has(f.incidentId)),
        lessons: data.lessons.filter((l) => ids.has(l.incidentId)),
        actions: data.actions.filter((a) => ids.has(a.incidentId)),
      };
    }
    return data;
  }, [data, role, me.sub]);

  const derived = useMemo(() => {
    if (!filteredData) return null;
    const { incidents, factors, lessons, actions } = filteredData;
    const repeats = computeRepeats(incidents, factors);
    const unlearned = findUnlearnedIncidents(incidents, lessons, nowIso);
    const closure = computeActionClosure(actions, nowIso);
    const fadingLessons = lessons
      .map((l) => ({ lesson: l, freshness: computeLessonFreshness(l, nowIso) }))
      .filter((x) => x.freshness?.fading);

    const today: TodayItem[] = [];

    if (unlearned[0]) {
      today.push({
        id: unlearned[0].id,
        title: `Unlearned Sev ${unlearned[0].severity}: ${unlearned[0].title}`,
        meta: `${unlearned[0].system} · no adopted lesson in 30d`,
        severity: 'bad',
      });
    }

    const firstOverdue =
      closure.overdueBuckets.over90[0] ??
      closure.overdueBuckets.d31to90[0] ??
      closure.overdueBuckets.d1to30[0];
    if (firstOverdue) {
      today.push({
        id: firstOverdue.incidentId,
        title: `${closure.openOverdueCount} overdue follow-up actions`,
        meta: firstOverdue.title,
        severity: 'warn',
      });
    }

    const repeatPair = repeats.pairs[0];
    if (repeatPair) {
      today.push({
        id: repeatPair.incidentIds[repeatPair.incidentIds.length - 1],
        title: `Repeating ${FACTOR_LABELS[repeatPair.factor]} on ${repeatPair.system}`,
        meta: `${repeatPair.count} incidents within 180d`,
        severity: 'warn',
      });
    }

    if (fadingLessons[0]) {
      today.push({
        id: fadingLessons[0].lesson.incidentId,
        title: `${fadingLessons.length} fading lessons need refresher`,
        meta: fadingLessons[0].lesson.text.slice(0, 64),
        severity: 'info',
      });
    }

    return { repeats, unlearned, closure, fadingLessons, today: today.slice(0, 5) };
  }, [filteredData, nowIso]);

  const focusedIncident = useMemo(() => {
    if (!filteredData || !focusedId) return null;
    const incident = filteredData.incidents.find((i) => i.id === focusedId);
    if (!incident) return null;
    return {
      incident,
      factors: filteredData.factors.filter((f) => f.incidentId === incident.id),
      lessons: filteredData.lessons.filter((l) => l.incidentId === incident.id),
      actions: filteredData.actions.filter((a) => a.incidentId === incident.id),
    };
  }, [filteredData, focusedId]);

  const legendItems = [
    { label: 'Long knot · Sev 1–2', color: 'var(--accent-10)' },
    { label: 'Glowing · Lesson adopted', color: '#c9974c' },
    { label: 'Loose · Unlearned', color: 'var(--fg-muted)' },
    { label: 'Loop · Repeat (180d)', color: 'var(--accent-8)' },
  ];

  const repeatPct = derived ? `${Math.round(derived.repeats.repeatRate * 100)}% repeat rate` : 'Loading…';

  return (
    <AppShell immersive>
      <DataState
        state={state}
        isEmpty={(d) => d.incidents.length === 0}
        empty={<EmptyState title="No incidents knotted yet">Record an incident to tie the first knot on the quipu.</EmptyState>}
      >
        {() =>
          filteredData &&
          derived && (
            <StagePage
              label="Lessons Quipu"
              view={view}
              title="The Quipu"
              meta={`${filteredData.incidents.length} incidents · ${repeatPct}`}
              breadcrumb={
                focusedIncident
                  ? [
                      { label: 'All cords', onClick: () => setFocusedId(null) },
                      { label: focusedIncident.incident.system },
                    ]
                  : [{ label: 'All cords' }]
              }
              topRight={
                <ViewToggle
                  value={view}
                  onChange={setView}
                  stageLabel="Quipu"
                  glass={view === 'stage'}
                />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as QuipuLens)} />}
              legend={<Legend title="Cord key" items={legendItems} collapsible />}
              bottomRight={
                <ViewAsSwitch options={ROLES} value={role} onChange={setRole} />
              }
              side={
                <TodayPanel
                  bare
                  items={derived.today}
                  activeId={focusedId ?? undefined}
                  onSelect={(item) => setFocusedId(item.id === focusedId ? null : item.id)}
                />
              }
              sideCount={derived.today.length}
              stage={
                <div className="relative h-full w-[calc(100%-var(--side-w,0px))]">
                  <QuipuScene
                    incidents={filteredData.incidents}
                    factors={filteredData.factors}
                    lessons={filteredData.lessons}
                    actions={filteredData.actions}
                    lens={lens}
                    focusedIncidentId={focusedId}
                    onSelectIncident={setFocusedId}
                    nowIso={nowIso}
                  />
                  {focusedIncident && (
                    <FloatingPanel className="absolute bottom-16 left-4 z-20 max-w-sm p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono text-muted">
                            {focusedIncident.incident.on.slice(0, 10)} · {focusedIncident.incident.system}
                          </p>
                          <h3 className="mt-0.5 text-sm font-semibold text-fg">
                            {focusedIncident.incident.title}
                          </h3>
                        </div>
                        <Badge tone={focusedIncident.incident.severity <= 2 ? 'bad' : 'neutral'}>
                          {SEVERITY_LABELS[focusedIncident.incident.severity]}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted">{focusedIncident.incident.summary}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {focusedIncident.factors.map((f) => (
                          <Badge key={f.id} tone="info">
                            {FACTOR_LABELS[f.factor]}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-xs">
                        <span className="text-muted">
                          {focusedIncident.lessons.filter((l) => l.status === 'adopted').length} adopted ·{' '}
                          {focusedIncident.actions.filter((a) => a.status === 'open').length} open actions
                        </span>
                        <Link to="/loom" className="font-medium text-accent-11 hover:underline">
                          Lesson loom →
                        </Link>
                      </div>
                    </FloatingPanel>
                  )}
                </div>
              }
              list={
                <div className="mx-auto max-w-5xl p-4 sm:p-6">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Date</Th>
                          <Th>Incident</Th>
                          <Th>System</Th>
                          <Th>Severity</Th>
                          <Th>Factors</Th>
                          <Th>Lesson status</Th>
                          <Th numeric>Restore (m)</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {filteredData.incidents.map((inc) => {
                          const incFactors = filteredData.factors.filter((f) => f.incidentId === inc.id);
                          const incLessons = filteredData.lessons.filter((l) => l.incidentId === inc.id);
                          const hasAdopted = incLessons.some((l) => l.status === 'adopted');
                          return (
                            <Tr key={inc.id} data-testid={`list-row-${inc.id}`}>
                              <Td className="font-mono text-xs text-muted">{inc.on.slice(0, 10)}</Td>
                              <Td className="font-medium text-fg">{inc.title}</Td>
                              <Td className="font-mono text-xs">{inc.system}</Td>
                              <Td>
                                <Badge tone={inc.severity <= 2 ? 'bad' : 'neutral'}>
                                  Sev {inc.severity}
                                </Badge>
                              </Td>
                              <Td>
                                <div className="flex flex-wrap gap-1">
                                  {incFactors.map((f) => (
                                    <Badge key={f.id} tone="info">
                                      {FACTOR_LABELS[f.factor]}
                                    </Badge>
                                  ))}
                                </div>
                              </Td>
                              <Td>
                                <Badge tone={hasAdopted ? 'ok' : 'warn'}>
                                  {hasAdopted ? 'Adopted' : 'Unlearned'}
                                </Badge>
                              </Td>
                              <Td numeric>{inc.minutesToRestore}</Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          )
        }
      </DataState>
    </AppShell>
  );
}
