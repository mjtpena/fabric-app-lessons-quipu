import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export const FACTOR_KINDS = [
  'config_change',
  'capacity',
  'dependency',
  'monitoring_gap',
  'process_gap',
  'handoff',
  'data_quality',
  'security',
  'deploy_tooling',
] as const;

export type FactorKind = (typeof FACTOR_KINDS)[number];

export const LESSON_KINDS = ['detect', 'respond', 'prevent', 'communicate'] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];

export const LESSON_STATUSES = ['proposed', 'adopted', 'retired'] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];

export const ACTION_STATUSES = ['open', 'done', 'dropped'] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const limits = {
  incidentTitle: { min: 3, max: 100 },
  system: { min: 1, max: 40 },
  summary: { min: 0, max: 500 },
  factorNote: { min: 0, max: 200 },
  lessonText: { min: 3, max: 300 },
  actionTitle: { min: 3, max: 120 },
} as const;

export interface Incident {
  id: string;
  title: string;
  on: string;
  severity: number;
  system: string;
  minutesToRestore: number;
  summary: string;
  ownerSub: string;
  ownerName: string;
}

export interface ContributingFactor {
  id: string;
  incidentId: string;
  factor: FactorKind;
  note: string | null;
  ownerSub: string;
}

export interface Lesson {
  id: string;
  incidentId: string;
  text: string;
  kind: LessonKind;
  status: LessonStatus;
  adoptedOn: string | null;
  lastCitedOn: string | null;
  citations: number;
  ownerSub: string;
}

export interface ActionItem {
  id: string;
  incidentId: string;
  title: string;
  assigneeSub: string;
  assigneeName: string;
  dueOn: string;
  doneOn: string | null;
  status: ActionStatus;
  ownerSub: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Incident: Incident;
  ContributingFactor: ContributingFactor;
  Lesson: Lesson;
  ActionItem: ActionItem;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Incident: {
    name: 'Incident',
    fields: {
      id: 'uuid',
      title: 'text',
      on: 'date',
      severity: 'int',
      system: 'text',
      minutesToRestore: 'int',
      summary: 'text',
      ownerSub: 'text',
      ownerName: 'text',
    },
  },
  ContributingFactor: {
    name: 'ContributingFactor',
    fields: {
      id: 'uuid',
      incidentId: 'uuid',
      factor: 'text',
      note: 'text',
      ownerSub: 'text',
    },
  },
  Lesson: {
    name: 'Lesson',
    fields: {
      id: 'uuid',
      incidentId: 'uuid',
      text: 'text',
      kind: 'text',
      status: 'text',
      adoptedOn: 'date',
      lastCitedOn: 'date',
      citations: 'int',
      ownerSub: 'text',
    },
  },
  ActionItem: {
    name: 'ActionItem',
    fields: {
      id: 'uuid',
      incidentId: 'uuid',
      title: 'text',
      assigneeSub: 'text',
      assigneeName: 'text',
      dueOn: 'date',
      doneOn: 'date',
      status: 'text',
      ownerSub: 'text',
    },
  },
};
