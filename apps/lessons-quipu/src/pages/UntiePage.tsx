import { useCallback, useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  InlineError,
  PageHeader,
  SegmentedControl,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { loadQuipuData, updateActionStatus } from '../domain/quipu';
import type { ActionItem, Schema } from '../model';

type Filter = 'open' | 'overdue' | 'done' | 'all';

export function UntiePage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadQuipuData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const [filter, setFilter] = useState<Filter>('overdue');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const nowMs = useMemo(() => Date.now(), []);

  const incidentsById = useMemo(
    () => new Map((state.data?.incidents ?? []).map((i) => [i.id, i])),
    [state.data],
  );

  const visible = useMemo(() => {
    const all = state.data?.actions ?? [];
    return all.filter((a) => {
      if (filter === 'open') return a.status === 'open';
      if (filter === 'overdue') return a.status === 'open' && Date.parse(a.dueOn) < nowMs;
      if (filter === 'done') return a.status === 'done';
      return true;
    });
  }, [state.data, filter, nowMs]);

  const changeStatus = async (action: ActionItem, status: 'done' | 'dropped') => {
    setError(null);
    setBusyId(action.id);
    try {
      await updateActionStatus(store, action, status, new Date().toISOString());
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update action.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader
          title="Untie"
          actions={
            <SegmentedControl
              label="Filter actions"
              value={filter}
              onChange={(v) => setFilter(v as Filter)}
              options={[
                { value: 'overdue', label: 'Overdue' },
                { value: 'open', label: 'Open' },
                { value: 'done', label: 'Done' },
                { value: 'all', label: 'All' },
              ]}
            />
          }
        />

        {error && <InlineError error={error} />}

        <DataState
          state={state}
          isEmpty={() => visible.length === 0}
          empty={<EmptyState title="No actions in this view">All matching subsidiary cords are tied off.</EmptyState>}
        >
          {() => (
            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Action</Th>
                    <Th>Assignee</Th>
                    <Th>Due</Th>
                    <Th>Status</Th>
                    <Th>Controls</Th>
                  </Tr>
                </thead>
                <tbody>
                  {visible.map((a) => {
                    const inc = incidentsById.get(a.incidentId);
                    const overdue = a.status === 'open' && Date.parse(a.dueOn) < nowMs;
                    return (
                      <Tr key={a.id}>
                        <Td>
                          <p className="font-medium text-fg">{a.title}</p>
                          {inc && (
                            <p className="font-mono text-xs text-muted">
                              {inc.system} · {inc.title}
                            </p>
                          )}
                        </Td>
                        <Td className="text-sm">{a.assigneeName}</Td>
                        <Td className="font-mono text-xs">{a.dueOn.slice(0, 10)}</Td>
                        <Td>
                          <Badge tone={overdue ? 'bad' : a.status === 'done' ? 'ok' : 'neutral'}>
                            {overdue ? 'Overdue' : a.status}
                          </Badge>
                        </Td>
                        <Td>
                          {a.status === 'open' && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                disabled={busyId === a.id}
                                onClick={() => changeStatus(a, 'done')}
                              >
                                Close
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busyId === a.id}
                                onClick={() => changeStatus(a, 'dropped')}
                              >
                                Drop
                              </Button>
                            </div>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
