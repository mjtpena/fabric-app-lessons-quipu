import { describe, expect, it } from 'vitest';

import type { ActionItem, ContributingFactor, Incident, Lesson } from '../model';
import {
  computeActionClosure,
  computeLessonFreshness,
  computeRepeats,
  computeRestoreStats,
  findUnlearnedIncidents,
} from './rules';

const NOW = '2026-12-01T12:00:00.000Z';

function inc(overrides: Partial<Incident> & { id: string; on: string }): Incident {
  return {
    title: 'Sample incident',
    severity: 2,
    system: 'checkout-api',
    minutesToRestore: 45,
    summary: 'Summary',
    ownerSub: 'u1',
    ownerName: 'Sam',
    ...overrides,
  };
}

function fac(incidentId: string, factor: ContributingFactor['factor'], id = `f-${incidentId}-${factor}`): ContributingFactor {
  return { id, incidentId, factor, note: null, ownerSub: 'u1' };
}

describe('Lessons Quipu domain rules', () => {
  it('AC1: counts two incidents with the same system & factor 120 days apart as a repeat, and 200 days apart as not', () => {
    const i1 = inc({ id: 'i1', system: 'checkout-api', on: '2026-01-10T10:00:00.000Z' });
    const i2 = inc({ id: 'i2', system: 'checkout-api', on: '2026-05-10T10:00:00.000Z' }); // 120 days apart
    const i3 = inc({ id: 'i3', system: 'ledger-core', on: '2026-01-10T10:00:00.000Z' });
    const i4 = inc({ id: 'i4', system: 'ledger-core', on: '2026-07-29T10:00:00.000Z' }); // 200 days apart

    const res = computeRepeats(
      [i1, i2, i3, i4],
      [
        fac('i1', 'monitoring_gap'),
        fac('i2', 'monitoring_gap'),
        fac('i3', 'config_change'),
        fac('i4', 'config_change'),
      ],
    );

    expect(res.edges).toHaveLength(1);
    expect(res.edges[0].system).toBe('checkout-api');
    expect(res.edges[0].daysApart).toBe(120);
    expect(res.repeatedIncidentIds.has('i1')).toBe(true);
    expect(res.repeatedIncidentIds.has('i2')).toBe(true);
    expect(res.repeatedIncidentIds.has('i3')).toBe(false);
    expect(res.repeatedIncidentIds.has('i4')).toBe(false);
    expect(res.repeatRate).toBeCloseTo(0.5);
  });

  it('AC2: flags a severity-2 incident with no adopted lesson after 30 days as unlearned', () => {
    const oldSev2 = inc({ id: 's2-old', severity: 2, on: '2026-10-15T12:00:00.000Z' }); // 47 days ago
    const recentSev2 = inc({ id: 's2-new', severity: 2, on: '2026-11-20T12:00:00.000Z' }); // 11 days ago
    const oldSev3 = inc({ id: 's3-old', severity: 3, on: '2026-10-15T12:00:00.000Z' });
    const learnedSev1 = inc({ id: 's1-ok', severity: 1, on: '2026-10-15T12:00:00.000Z' });

    const lessons: Lesson[] = [
      {
        id: 'l1',
        incidentId: 's2-old',
        text: 'Proposed only',
        kind: 'detect',
        status: 'proposed',
        adoptedOn: null,
        lastCitedOn: null,
        citations: 0,
        ownerSub: 'u1',
      },
      {
        id: 'l2',
        incidentId: 's1-ok',
        text: 'Adopted within 30 days',
        kind: 'prevent',
        status: 'adopted',
        adoptedOn: '2026-10-25T12:00:00.000Z',
        lastCitedOn: '2026-10-25T12:00:00.000Z',
        citations: 1,
        ownerSub: 'u1',
      },
    ];

    const unlearned = findUnlearnedIncidents([oldSev2, recentSev2, oldSev3, learnedSev1], lessons, NOW);
    expect(unlearned.map((x) => x.id)).toEqual(['s2-old']);
  });

  it('AC3: lesson cited 180 days ago has weight 0.25 (fading boundary); at 181 days it is fading', () => {
    const base: Omit<Lesson, 'id' | 'lastCitedOn'> = {
      incidentId: 'i1',
      text: 'Add canary alert',
      kind: 'detect',
      status: 'adopted',
      adoptedOn: '2026-01-01T12:00:00.000Z',
      citations: 2,
      ownerSub: 'u1',
    };

    const at180 = computeLessonFreshness(
      { ...base, id: 'l-180', lastCitedOn: new Date(Date.parse(NOW) - 180 * 86_400_000).toISOString() },
      NOW,
    )!;
    const at181 = computeLessonFreshness(
      { ...base, id: 'l-181', lastCitedOn: new Date(Date.parse(NOW) - 181 * 86_400_000).toISOString() },
      NOW,
    )!;

    expect(at180.weight).toBeCloseTo(0.25, 6);
    expect(at180.atBoundary).toBe(true);
    expect(at180.fading).toBe(false);

    expect(at181.weight).toBeLessThan(0.25);
    expect(at181.atBoundary).toBe(false);
    expect(at181.fading).toBe(true);
  });

  it('AC4: does not report a restore-time trend when a quarter has fewer than 5 incidents', () => {
    const q1 = Array.from({ length: 5 }, (_, i) =>
      inc({ id: `q1-${i}`, on: `2026-02-0${i + 1}T10:00:00.000Z`, minutesToRestore: 60 }),
    );
    const q2Four = Array.from({ length: 4 }, (_, i) =>
      inc({ id: `q2-${i}`, on: `2026-05-0${i + 1}T10:00:00.000Z`, minutesToRestore: 30 }),
    );

    const noTrend = computeRestoreStats([...q1, ...q2Four]);
    expect(noTrend.trend).toBeNull();

    const q2Five = [
      ...q2Four,
      inc({ id: 'q2-4', on: '2026-05-09T10:00:00.000Z', minutesToRestore: 30 }),
    ];
    const withTrend = computeRestoreStats([...q1, ...q2Five]);
    expect(withTrend.trend).not.toBeNull();
    expect(withTrend.trend?.improved).toBe(true);
    expect(withTrend.trend?.deltaMedianMinutes).toBe(-30);
  });

  it('Rule 3: computes on-time rate, late-done median, and overdue buckets', () => {
    const actions: ActionItem[] = [
      {
        id: 'a1',
        incidentId: 'i1',
        title: 'Done on time',
        assigneeSub: 'u1',
        assigneeName: 'Sam',
        dueOn: '2026-11-10T12:00:00.000Z',
        doneOn: '2026-11-09T12:00:00.000Z',
        status: 'done',
        ownerSub: 'u1',
      },
      {
        id: 'a2',
        incidentId: 'i1',
        title: 'Done 10d late',
        assigneeSub: 'u1',
        assigneeName: 'Sam',
        dueOn: '2026-11-10T12:00:00.000Z',
        doneOn: '2026-11-20T12:00:00.000Z',
        status: 'done',
        ownerSub: 'u1',
      },
      {
        id: 'a3',
        incidentId: 'i1',
        title: 'Open 15d overdue',
        assigneeSub: 'u1',
        assigneeName: 'Sam',
        dueOn: '2026-11-16T12:00:00.000Z',
        doneOn: null,
        status: 'open',
        ownerSub: 'u1',
      },
      {
        id: 'a4',
        incidentId: 'i1',
        title: 'Open 50d overdue',
        assigneeSub: 'u1',
        assigneeName: 'Sam',
        dueOn: '2026-10-12T12:00:00.000Z',
        doneOn: null,
        status: 'open',
        ownerSub: 'u1',
      },
      {
        id: 'a5',
        incidentId: 'i1',
        title: 'Open 105d overdue',
        assigneeSub: 'u1',
        assigneeName: 'Sam',
        dueOn: '2026-08-18T12:00:00.000Z',
        doneOn: null,
        status: 'open',
        ownerSub: 'u1',
      },
    ];

    const stats = computeActionClosure(actions, NOW);
    expect(stats.totalDue).toBe(5);
    expect(stats.doneOnTime).toBe(1);
    expect(stats.onTimeRate).toBeCloseTo(0.2);
    expect(stats.medianDaysOverdueLateDone).toBe(10);
    expect(stats.overdueBuckets.d1to30).toHaveLength(1);
    expect(stats.overdueBuckets.d31to90).toHaveLength(1);
    expect(stats.overdueBuckets.over90).toHaveLength(1);
    expect(stats.openOverdueCount).toBe(3);
  });
});
