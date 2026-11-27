import { ActionItem } from './ActionItem.js';
import { AppMarker } from './AppMarker.js';
import { ContributingFactor } from './ContributingFactor.js';
import { Incident } from './Incident.js';
import { Lesson } from './Lesson.js';
import { Person } from './Person.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Incident: Incident;
  ContributingFactor: ContributingFactor;
  Lesson: Lesson;
  ActionItem: ActionItem;
};

export const schema = [Person, AppMarker, Incident, ContributingFactor, Lesson, ActionItem];
