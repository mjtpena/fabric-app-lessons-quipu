import { RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type ActionItem,
  type ActionStatus,
  type ContributingFactor,
  type FactorKind,
  type Incident,
  type Lesson,
  type LessonKind,
  type Schema,
} from '../model';

export interface QuipuData {
  incidents: Incident[];
  factors: ContributingFactor[];
  lessons: Lesson[];
  actions: ActionItem[];
}

export async function loadQuipuData(store: DataStore<Schema>): Promise<QuipuData> {
  const [incidents, factors, lessons, actions] = await Promise.all([
    store.repo('Incident').list(),
    store.repo('ContributingFactor').list(),
    store.repo('Lesson').list(),
    store.repo('ActionItem').list(),
  ]);
  incidents.sort((a, b) => Date.parse(b.on) - Date.parse(a.on));
  return { incidents, factors, lessons, actions };
}

export interface CreateIncidentInput {
  title: string;
  on: string;
  severity: number;
  system: string;
  minutesToRestore: number;
  summary: string;
  factors: { factor: FactorKind; note?: string }[];
  initialAction?: { title: string; dueOn: string };
}

export async function createIncidentWithFactors(
  store: DataStore<Schema>,
  me: Person,
  input: CreateIncidentInput,
): Promise<Incident> {
  const title = input.title.trim();
  const system = input.system.trim();
  const summary = input.summary.trim();

  if (title.length < limits.incidentTitle.min || title.length > limits.incidentTitle.max) {
    throw new RuleError(`Title must be ${limits.incidentTitle.min}–${limits.incidentTitle.max} characters.`);
  }
  if (system.length < limits.system.min || system.length > limits.system.max) {
    throw new RuleError(`System must be ${limits.system.min}–${limits.system.max} characters.`);
  }
  if (input.severity < 1 || input.severity > 4 || !Number.isInteger(input.severity)) {
    throw new RuleError('Severity must be an integer between 1 and 4.');
  }
  if (input.minutesToRestore < 1 || !Number.isInteger(input.minutesToRestore)) {
    throw new RuleError('Minutes to restore must be a positive whole number.');
  }
  if (input.factors.length === 0) {
    throw new RuleError('Select at least one contributing factor.');
  }

  const incident = await store.repo('Incident').create({
    title,
    on: input.on,
    severity: input.severity,
    system,
    minutesToRestore: input.minutesToRestore,
    summary: summary.slice(0, limits.summary.max),
    ownerSub: me.sub,
    ownerName: me.displayName,
  });

  for (const f of input.factors) {
    await store.repo('ContributingFactor').create({
      incidentId: incident.id,
      factor: f.factor,
      note: f.note?.trim() ? f.note.trim().slice(0, limits.factorNote.max) : null,
      ownerSub: me.sub,
    });
  }

  if (input.initialAction && input.initialAction.title.trim().length >= limits.actionTitle.min) {
    await store.repo('ActionItem').create({
      incidentId: incident.id,
      title: input.initialAction.title.trim().slice(0, limits.actionTitle.max),
      assigneeSub: me.sub,
      assigneeName: me.displayName,
      dueOn: input.initialAction.dueOn,
      doneOn: null,
      status: 'open',
      ownerSub: me.sub,
    });
  }

  return incident;
}

export async function createLesson(
  store: DataStore<Schema>,
  me: Person,
  input: { incidentId: string; text: string; kind: LessonKind },
): Promise<Lesson> {
  const text = input.text.trim();
  if (text.length < limits.lessonText.min || text.length > limits.lessonText.max) {
    throw new RuleError(`Lesson must be ${limits.lessonText.min}–${limits.lessonText.max} characters.`);
  }

  return store.repo('Lesson').create({
    incidentId: input.incidentId,
    text,
    kind: input.kind,
    status: 'proposed',
    adoptedOn: null,
    lastCitedOn: null,
    citations: 0,
    ownerSub: me.sub,
  });
}

export async function adoptLesson(
  store: DataStore<Schema>,
  me: Person,
  lesson: Lesson,
  incident: Incident | undefined,
  nowIso: string,
): Promise<Lesson> {
  if (!me.isAdmin) {
    throw new RuleError('Only the reliability lead can adopt a lesson.');
  }
  if (lesson.ownerSub === me.sub || incident?.ownerSub === me.sub) {
    throw new RuleError('Separation of duties: an incident or lesson owner cannot adopt their own lesson.');
  }
  return store.repo('Lesson').update(lesson.id, {
    status: 'adopted',
    adoptedOn: nowIso,
    lastCitedOn: nowIso,
  });
}

export async function retireLesson(
  store: DataStore<Schema>,
  me: Person,
  lesson: Lesson,
): Promise<Lesson> {
  if (!me.isAdmin) {
    throw new RuleError('Only the reliability lead can retire a lesson.');
  }
  return store.repo('Lesson').update(lesson.id, { status: 'retired' });
}

export async function citeLesson(
  store: DataStore<Schema>,
  lesson: Lesson,
  nowIso: string,
): Promise<Lesson> {
  if (lesson.status !== 'adopted') {
    throw new RuleError('Only adopted lessons can be cited.');
  }
  return store.repo('Lesson').update(lesson.id, {
    citations: lesson.citations + 1,
    lastCitedOn: nowIso,
  });
}

export async function createActionItem(
  store: DataStore<Schema>,
  me: Person,
  input: { incidentId: string; title: string; dueOn: string },
): Promise<ActionItem> {
  const title = input.title.trim();
  if (title.length < limits.actionTitle.min || title.length > limits.actionTitle.max) {
    throw new RuleError(`Action title must be ${limits.actionTitle.min}–${limits.actionTitle.max} characters.`);
  }
  return store.repo('ActionItem').create({
    incidentId: input.incidentId,
    title,
    assigneeSub: me.sub,
    assigneeName: me.displayName,
    dueOn: input.dueOn,
    doneOn: null,
    status: 'open',
    ownerSub: me.sub,
  });
}

export async function updateActionStatus(
  store: DataStore<Schema>,
  action: ActionItem,
  status: ActionStatus,
  nowIso: string,
): Promise<ActionItem> {
  return store.repo('ActionItem').update(action.id, {
    status,
    doneOn: status === 'done' ? nowIso : null,
  });
}
