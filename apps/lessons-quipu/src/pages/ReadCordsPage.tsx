import { useCallback, useMemo } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Callout,
  DataState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { FACTOR_LABELS, MIN_PER_PERIOD, REPEAT_WINDOW_DAYS } from '../domain/config';
import { loadQuipuData } from '../domain/quipu';
import {
  computeActionClosure,
  computeRepeats,
  computeRestoreStats,
  findUnlearnedIncidents,
} from '../domain/rules';
import type { Schema } from '../model';

export function ReadCordsPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadQuipuData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const nowIso = useMemo(() => new Date().toISOString(), []);

  const analysis = useMemo(() => {
    if (!state.data) return null;
    const { incidents, factors, lessons, actions } = state.data;
    return {
      repeats: computeRepeats(incidents, factors),
      closure: computeActionClosure(actions, nowIso),
      restore: computeRestoreStats(incidents),
      unlearned: findUnlearnedIncidents(incidents, lessons, nowIso),
    };
  }, [state.data, nowIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
        <PageHeader title="Read the cords" />

        <DataState state={state}>
          {() =>
            analysis && (
              <>
                <StatStrip>
                  <Stat
                    label="Repeat rate (180d)"
                    value={`${Math.round(analysis.repeats.repeatRate * 100)}%`}
                    hint={`${analysis.repeats.pairs.length} repeating pairs`}
                  />
                  <Stat
                    label="Action on-time closure"
                    value={`${Math.round(analysis.closure.onTimeRate * 100)}%`}
                    hint={`${analysis.closure.openOverdueCount} open overdue`}
                  />
                  <Stat
                    label="Unlearned Sev 1–2"
                    value={String(analysis.unlearned.length)}
                    hint="No adopted lesson in 30d"
                  />
                  <Stat
                    label="Late-done median"
                    value={
                      analysis.closure.medianDaysOverdueLateDone !== null
                        ? `${analysis.closure.medianDaysOverdueLateDone}d`
                        : '—'
                    }
                    hint={`${analysis.closure.lateDoneCount} late closures`}
                  />
                </StatStrip>

                <Section title={`Repeating (system, factor) pairs within ${REPEAT_WINDOW_DAYS} days`}>
                  {analysis.repeats.pairs.length === 0 ? (
                    <Callout tone="ok" title="No repeats detected">
                      No (system, factor) pair recurred within {REPEAT_WINDOW_DAYS} days.
                    </Callout>
                  ) : (
                    <TableWrap>
                      <Table>
                        <thead>
                          <Tr>
                            <Th>System</Th>
                            <Th>Contributing factor</Th>
                            <Th numeric>Incidents in window</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {analysis.repeats.pairs.map((p) => (
                            <Tr key={`${p.system}-${p.factor}`}>
                              <Td className="font-mono text-xs">{p.system}</Td>
                              <Td>
                                <Badge tone="info">{FACTOR_LABELS[p.factor]}</Badge>
                              </Td>
                              <Td numeric>{p.count}</Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  )}
                </Section>

                <Section title="Time to restore by quarter">
                  {analysis.restore.trend ? (
                    <Callout
                      tone={analysis.restore.trend.improved ? 'ok' : 'warn'}
                      title={`Quarter trend (${analysis.restore.trend.fromPeriod} → ${analysis.restore.trend.toPeriod})`}
                    >
                      Median restore time changed by{' '}
                      {analysis.restore.trend.deltaMedianMinutes > 0 ? '+' : ''}
                      {analysis.restore.trend.deltaMedianMinutes} minutes.
                    </Callout>
                  ) : (
                    <Callout tone="neutral" title="Trend withheld">
                      At least {MIN_PER_PERIOD} incidents are required in each consecutive quarter to report a trend.
                    </Callout>
                  )}

                  <div className="mt-4">
                    <TableWrap>
                      <Table>
                        <thead>
                          <Tr>
                            <Th>Quarter</Th>
                            <Th numeric>Incidents</Th>
                            <Th numeric>Median (m)</Th>
                            <Th numeric>P90 (m)</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {analysis.restore.byQuarter.map((q) => (
                            <Tr key={q.key}>
                              <Td className="font-mono text-xs">{q.key}</Td>
                              <Td numeric>{q.count}</Td>
                              <Td numeric>{q.medianMinutes}</Td>
                              <Td numeric>{q.p90Minutes}</Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  </div>
                </Section>

                <Section title="Open overdue action buckets">
                  <StatStrip>
                    <Stat label="1–30 days" value={String(analysis.closure.overdueBuckets.d1to30.length)} />
                    <Stat label="31–90 days" value={String(analysis.closure.overdueBuckets.d31to90.length)} />
                    <Stat label="Over 90 days" value={String(analysis.closure.overdueBuckets.over90.length)} />
                  </StatStrip>
                </Section>
              </>
            )
          }
        </DataState>
      </div>
    </AppShell>
  );
}
