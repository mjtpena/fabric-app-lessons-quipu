import { useCallback, useMemo } from 'react';

import { useAsync } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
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

import { FACTOR_LABELS } from '../domain/config';
import { loadQuipuData } from '../domain/quipu';
import {
  computeActionClosure,
  computeRepeats,
  computeRestoreStats,
  findUnlearnedIncidents,
} from '../domain/rules';
import type { Schema } from '../model';

export function YearBookPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadQuipuData(store), [store]);
  const state = useAsync(load, [load]);
  const nowIso = useMemo(() => new Date().toISOString(), []);

  const summary = useMemo(() => {
    if (!state.data) return null;
    const { incidents, factors, lessons, actions } = state.data;
    return {
      repeats: computeRepeats(incidents, factors),
      closure: computeActionClosure(actions, nowIso),
      restore: computeRestoreStats(incidents),
      unlearned: findUnlearnedIncidents(incidents, lessons, nowIso),
      adoptedLessons: lessons.filter((l) => l.status === 'adopted'),
    };
  }, [state.data, nowIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
        <PageHeader
          title="Year book"
          actions={
            <Button variant="secondary" onClick={() => window.print()}>
              Print chronicle
            </Button>
          }
        />

        <DataState state={state}>
          {(data) =>
            summary && (
              <>
                <StatStrip>
                  <Stat label="Incidents" value={String(data.incidents.length)} />
                  <Stat
                    label="Repeat rate"
                    value={`${Math.round(summary.repeats.repeatRate * 100)}%`}
                  />
                  <Stat label="Adopted lessons" value={String(summary.adoptedLessons.length)} />
                  <Stat
                    label="Action on-time"
                    value={`${Math.round(summary.closure.onTimeRate * 100)}%`}
                  />
                </StatStrip>

                <Section title="Chronicle of incidents">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Date</Th>
                          <Th>System</Th>
                          <Th>Incident</Th>
                          <Th>Severity</Th>
                          <Th>Factors</Th>
                          <Th numeric>Restore (m)</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {data.incidents.map((inc) => {
                          const incFactors = data.factors.filter((f) => f.incidentId === inc.id);
                          return (
                            <Tr key={inc.id}>
                              <Td className="font-mono text-xs">{inc.on.slice(0, 10)}</Td>
                              <Td className="font-mono text-xs">{inc.system}</Td>
                              <Td className="font-medium text-fg">{inc.title}</Td>
                              <Td>Sev {inc.severity}</Td>
                              <Td>
                                {incFactors.map((f) => (
                                  <Badge key={f.id} tone="info" className="mr-1">
                                    {FACTOR_LABELS[f.factor]}
                                  </Badge>
                                ))}
                              </Td>
                              <Td numeric>{inc.minutesToRestore}</Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </>
            )
          }
        </DataState>
      </div>
    </AppShell>
  );
}
