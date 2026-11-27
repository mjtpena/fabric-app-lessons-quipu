import type { ActionItem, ContributingFactor, FactorKind, Incident, Lesson } from '../model';
import {
  FADING,
  FRESHNESS_HALF_LIFE_DAYS,
  LESSON_DEADLINE_DAYS,
  MIN_PER_PERIOD,
  REPEAT_WINDOW_DAYS,
} from './config';

const MS_PER_DAY = 86_400_000;

export function daysBetween(aIso: string, bIso: string): number {
  const a = Date.parse(aIso);
  const b = Date.parse(bIso);
  return Math.floor((b - a) / MS_PER_DAY);
}

export function absDaysBetween(aIso: string, bIso: string): number {
  const a = Date.parse(aIso);
  const b = Date.parse(bIso);
  return Math.abs(b - a) / MS_PER_DAY;
}

export interface RepeatEdge {
  system: string;
  factor: FactorKind;
  earlierIncidentId: string;
  laterIncidentId: string;
  daysApart: number;
}

export interface RepeatPairSummary {
  system: string;
  factor: FactorKind;
  incidentIds: string[];
  count: number;
}

export interface RepeatAnalysis {
  edges: RepeatEdge[];
  pairs: RepeatPairSummary[];
  repeatedIncidentIds: Set<string>;
  repeatRate: number;
}

/**
 * Rule 1: Same (system, factor) pair in at least 2 incidents within REPEAT_WINDOW_DAYS (180).
 * Repeat rate = incidents containing at least one repeated pair / all incidents.
 */
export function computeRepeats(
  incidents: Incident[],
  factors: ContributingFactor[],
): RepeatAnalysis {
  const byId = new Map(incidents.map((i) => [i.id, i]));
  const grouped = new Map<string, { system: string; factor: FactorKind; items: Incident[] }>();

  for (const f of factors) {
    const inc = byId.get(f.incidentId);
    if (!inc) continue;
    const key = `${inc.system}::${f.factor}`;
    let bucket = grouped.get(key);
    if (!bucket) {
      bucket = { system: inc.system, factor: f.factor, items: [] };
      grouped.set(key, bucket);
    }
    if (!bucket.items.some((x) => x.id === inc.id)) {
      bucket.items.push(inc);
    }
  }

  const edges: RepeatEdge[] = [];
  const pairs: RepeatPairSummary[] = [];
  const repeatedIncidentIds = new Set<string>();

  for (const { system, factor, items } of grouped.values()) {
    if (items.length < 2) continue;
    const sorted = [...items].sort((a, b) => Date.parse(a.on) - Date.parse(b.on));
    const pairIncidentIds = new Set<string>();

    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const days = absDaysBetween(sorted[i].on, sorted[j].on);
        if (days <= REPEAT_WINDOW_DAYS) {
          edges.push({
            system,
            factor,
            earlierIncidentId: sorted[i].id,
            laterIncidentId: sorted[j].id,
            daysApart: Math.round(days),
          });
          pairIncidentIds.add(sorted[i].id);
          pairIncidentIds.add(sorted[j].id);
          repeatedIncidentIds.add(sorted[i].id);
          repeatedIncidentIds.add(sorted[j].id);
        }
      }
    }

    if (pairIncidentIds.size >= 2) {
      pairs.push({
        system,
        factor,
        incidentIds: [...pairIncidentIds],
        count: pairIncidentIds.size,
      });
    }
  }

  pairs.sort((a, b) => b.count - a.count || a.system.localeCompare(b.system));
  const repeatRate = incidents.length === 0 ? 0 : repeatedIncidentIds.size / incidents.length;

  return { edges, pairs, repeatedIncidentIds, repeatRate };
}

export interface LessonFreshness {
  lessonId: string;
  daysSince: number;
  weight: number;
  fading: boolean;
  atBoundary: boolean;
}

/**
 * Rule 2: weight = 0.5^(daysSince(lastCitedOn ?? adoptedOn) / 90).
 * Below FADING (0.25) -> fading = true. At exactly 0.25 -> atBoundary = true, fading = false.
 */
export function computeLessonFreshness(lesson: Lesson, nowIso: string): LessonFreshness | null {
  if (lesson.status !== 'adopted') return null;
  const refDate = lesson.lastCitedOn ?? lesson.adoptedOn;
  if (!refDate) return null;

  const rawDays = Math.max(0, (Date.parse(nowIso) - Date.parse(refDate)) / MS_PER_DAY);
  const weight = Math.pow(0.5, rawDays / FRESHNESS_HALF_LIFE_DAYS);
  const atBoundary = Math.abs(weight - FADING) < 1e-9;
  const fading = !atBoundary && weight < FADING;

  return {
    lessonId: lesson.id,
    daysSince: Math.floor(rawDays),
    weight,
    fading,
    atBoundary,
  };
}

export interface ActionClosureStats {
  totalDue: number;
  doneOnTime: number;
  onTimeRate: number;
  lateDoneCount: number;
  medianDaysOverdueLateDone: number | null;
  overdueBuckets: {
    d1to30: ActionItem[];
    d31to90: ActionItem[];
    over90: ActionItem[];
  };
  openOverdueCount: number;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Nearest-rank percentile (e.g. p = 0.9 for 90th percentile). */
export function percentileNearestRank(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.min(sorted.length, Math.ceil(p * sorted.length)));
  return sorted[rank - 1];
}

/**
 * Rule 3: on-time rate = done by dueOn / due; median days overdue for late-done;
 * open overdue actions in buckets 1-30, 31-90, over 90 days.
 */
export function computeActionClosure(actions: ActionItem[], nowIso: string): ActionClosureStats {
  const nowMs = Date.parse(nowIso);
  let totalDue = 0;
  let doneOnTime = 0;
  const lateDoneDays: number[] = [];
  const d1to30: ActionItem[] = [];
  const d31to90: ActionItem[] = [];
  const over90: ActionItem[] = [];

  for (const a of actions) {
    if (a.status === 'dropped') continue;
    const dueMs = Date.parse(a.dueOn);
    const isDueOrDone = dueMs <= nowMs || a.status === 'done';
    if (isDueOrDone) {
      totalDue++;
    }

    if (a.status === 'done' && a.doneOn) {
      const doneMs = Date.parse(a.doneOn);
      if (doneMs <= dueMs) {
        doneOnTime++;
      } else {
        lateDoneDays.push(Math.ceil((doneMs - dueMs) / MS_PER_DAY));
      }
    } else if (a.status === 'open' && nowMs > dueMs) {
      const overdueDays = Math.ceil((nowMs - dueMs) / MS_PER_DAY);
      if (overdueDays <= 30) d1to30.push(a);
      else if (overdueDays <= 90) d31to90.push(a);
      else over90.push(a);
    }
  }

  return {
    totalDue,
    doneOnTime,
    onTimeRate: totalDue === 0 ? 1 : doneOnTime / totalDue,
    lateDoneCount: lateDoneDays.length,
    medianDaysOverdueLateDone: median(lateDoneDays),
    overdueBuckets: { d1to30, d31to90, over90 },
    openOverdueCount: d1to30.length + d31to90.length + over90.length,
  };
}

export function quarterKey(isoDate: string): string {
  const d = new Date(isoDate);
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${d.getUTCFullYear()}-Q${q}`;
}

export interface RestorePeriodStat {
  key: string;
  count: number;
  medianMinutes: number;
  p90Minutes: number;
}

export interface RestoreTrend {
  fromPeriod: string;
  toPeriod: string;
  deltaMedianMinutes: number;
  improved: boolean;
}

export interface RestoreAnalysis {
  bySeverity: { severity: number; count: number; medianMinutes: number; p90Minutes: number }[];
  byQuarter: RestorePeriodStat[];
  trend: RestoreTrend | null;
}

/**
 * Rule 4: Median and 90th percentile (nearest rank) per severity and quarter;
 * a trend is reported only with at least MIN_PER_PERIOD (5) incidents in each period.
 */
export function computeRestoreStats(incidents: Incident[]): RestoreAnalysis {
  const sevMap = new Map<number, number[]>();
  const qMap = new Map<string, number[]>();

  for (const inc of incidents) {
    const sList = sevMap.get(inc.severity) ?? [];
    sList.push(inc.minutesToRestore);
    sevMap.set(inc.severity, sList);

    const q = quarterKey(inc.on);
    const qList = qMap.get(q) ?? [];
    qList.push(inc.minutesToRestore);
    qMap.set(q, qList);
  }

  const bySeverity = [1, 2, 3, 4]
    .filter((s) => sevMap.has(s))
    .map((severity) => {
      const vals = sevMap.get(severity)!;
      return {
        severity,
        count: vals.length,
        medianMinutes: Math.round(median(vals) ?? 0),
        p90Minutes: Math.round(percentileNearestRank(vals, 0.9) ?? 0),
      };
    });

  const byQuarter = [...qMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, vals]) => ({
      key,
      count: vals.length,
      medianMinutes: Math.round(median(vals) ?? 0),
      p90Minutes: Math.round(percentileNearestRank(vals, 0.9) ?? 0),
    }));

  let trend: RestoreTrend | null = null;
  if (byQuarter.length >= 2) {
    const prev = byQuarter[byQuarter.length - 2];
    const curr = byQuarter[byQuarter.length - 1];
    if (prev.count >= MIN_PER_PERIOD && curr.count >= MIN_PER_PERIOD) {
      const delta = curr.medianMinutes - prev.medianMinutes;
      trend = {
        fromPeriod: prev.key,
        toPeriod: curr.key,
        deltaMedianMinutes: delta,
        improved: delta < 0,
      };
    }
  }

  return { bySeverity, byQuarter, trend };
}

/**
 * Rule 5: An incident of severity 1 or 2 with no adopted lesson within LESSON_DEADLINE_DAYS (30) of its date.
 */
export function findUnlearnedIncidents(
  incidents: Incident[],
  lessons: Lesson[],
  nowIso: string,
): Incident[] {
  const lessonsByIncident = new Map<string, Lesson[]>();
  for (const l of lessons) {
    const list = lessonsByIncident.get(l.incidentId) ?? [];
    list.push(l);
    lessonsByIncident.set(l.incidentId, list);
  }

  const unlearned: Incident[] = [];
  for (const inc of incidents) {
    if (inc.severity !== 1 && inc.severity !== 2) continue;
    const ageDays = daysBetween(inc.on, nowIso);
    if (ageDays < LESSON_DEADLINE_DAYS) continue;

    const incLessons = lessonsByIncident.get(inc.id) ?? [];
    const hasAdoptedInTime = incLessons.some((l) => {
      if (l.status !== 'adopted') return false;
      if (!l.adoptedOn) return true;
      return daysBetween(inc.on, l.adoptedOn) <= LESSON_DEADLINE_DAYS;
    });

    if (!hasAdoptedInTime) {
      unlearned.push(inc);
    }
  }

  return unlearned.sort((a, b) => a.severity - b.severity || Date.parse(a.on) - Date.parse(b.on));
}
