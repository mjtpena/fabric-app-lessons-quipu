import { useCallback, useMemo, useState, type FormEvent } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  Field,
  InlineError,
  PageHeader,
  Select,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { LESSON_KIND_LABELS } from '../domain/config';
import { adoptLesson, citeLesson, createLesson, loadQuipuData, retireLesson } from '../domain/quipu';
import { computeLessonFreshness } from '../domain/rules';
import { LESSON_KINDS, type LessonKind, type Schema } from '../model';

export function LessonLoomPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadQuipuData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const [incidentId, setIncidentId] = useState('');
  const [kind, setKind] = useState<LessonKind>('prevent');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const nowIso = useMemo(() => new Date().toISOString(), []);

  const incidentsById = useMemo(
    () => new Map((state.data?.incidents ?? []).map((i) => [i.id, i])),
    [state.data],
  );

  const handleDraft = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const targetIncId = incidentId || state.data?.incidents[0]?.id;
    if (!targetIncId) return;
    try {
      await createLesson(store, me, { incidentId: targetIncId, kind, text });
      setText('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not draft lesson.');
    }
  };

  const handleAdopt = async (lessonId: string) => {
    const lesson = state.data?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    setError(null);
    setBusyId(lessonId);
    try {
      await adoptLesson(store, me, lesson, incidentsById.get(lesson.incidentId), new Date().toISOString());
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not adopt lesson.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetire = async (lessonId: string) => {
    const lesson = state.data?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    setError(null);
    setBusyId(lessonId);
    try {
      await retireLesson(store, me, lesson);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not retire lesson.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCite = async (lessonId: string) => {
    const lesson = state.data?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    setError(null);
    setBusyId(lessonId);
    try {
      await citeLesson(store, lesson, new Date().toISOString());
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cite lesson.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <PageHeader title="Lesson loom" />

        {error && <InlineError error={error} />}

        <DataState state={state}>
          {(data) => (
            <>
              <Card className="p-5">
                <form onSubmit={handleDraft} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <Field label="Incident" htmlFor="loom-inc">
                        <Select
                          id="loom-inc"
                          value={incidentId || data.incidents[0]?.id || ''}
                          onChange={(e) => setIncidentId(e.target.value)}
                        >
                          {data.incidents.map((inc) => (
                            <option key={inc.id} value={inc.id}>
                              {inc.on.slice(0, 10)} · {inc.system} · {inc.title}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                    <Field label="Lesson kind" htmlFor="loom-kind">
                      <Select
                        id="loom-kind"
                        value={kind}
                        onChange={(e) => setKind(e.target.value as LessonKind)}
                      >
                        {LESSON_KINDS.map((k) => (
                          <option key={k} value={k}>
                            {LESSON_KIND_LABELS[k]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Lesson text" htmlFor="loom-text">
                    <TextArea
                      id="loom-text"
                      rows={2}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="What change in detection, response, prevention or communication prevents recurrence?"
                      required
                    />
                  </Field>
                  <div className="flex justify-end">
                    <Button type="submit">Draft lesson</Button>
                  </div>
                </form>
              </Card>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Lesson</Th>
                      <Th>Kind</Th>
                      <Th>Status</Th>
                      <Th numeric>Freshness</Th>
                      <Th numeric>Citations</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.lessons.map((l) => {
                      const inc = incidentsById.get(l.incidentId);
                      const fresh = computeLessonFreshness(l, nowIso);
                      return (
                        <Tr key={l.id}>
                          <Td>
                            <p className="font-medium text-fg">{l.text}</p>
                            {inc && (
                              <p className="font-mono text-xs text-muted">
                                {inc.system} · {inc.title}
                              </p>
                            )}
                          </Td>
                          <Td>
                            <Badge tone="neutral">{LESSON_KIND_LABELS[l.kind]}</Badge>
                          </Td>
                          <Td>
                            <Badge
                              tone={
                                l.status === 'adopted'
                                  ? fresh?.fading
                                    ? 'warn'
                                    : 'ok'
                                  : l.status === 'proposed'
                                    ? 'info'
                                    : 'neutral'
                              }
                            >
                              {l.status === 'adopted' && fresh?.fading ? 'Fading' : l.status}
                            </Badge>
                          </Td>
                          <Td numeric>{fresh ? fresh.weight.toFixed(2) : '—'}</Td>
                          <Td numeric>{l.citations}</Td>
                          <Td>
                            <div className="flex flex-wrap gap-1.5">
                              {l.status === 'proposed' && me.isAdmin && (
                                <Button
                                  size="sm"
                                  disabled={busyId === l.id}
                                  onClick={() => handleAdopt(l.id)}
                                >
                                  Adopt
                                </Button>
                              )}
                              {l.status === 'adopted' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={busyId === l.id}
                                  onClick={() => handleCite(l.id)}
                                >
                                  Cite
                                </Button>
                              )}
                              {l.status !== 'retired' && me.isAdmin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busyId === l.id}
                                  onClick={() => handleRetire(l.id)}
                                >
                                  Retire
                                </Button>
                              )}
                            </div>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
