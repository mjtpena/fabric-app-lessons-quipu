/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Reliability lead' },
  { sub: 'demo-user', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Incident owner' },
];

export const config: AppConfig<Schema> = {
  appId: 'lessons-quipu',
  title: 'Lessons Quipu',
  tagline: 'incident lessons chronicle',
  accent: 'plum',
  logoPaths: [
    'M3 5h18',
    'M7 5v14',
    'M12 5v16',
    'M17 5v12',
    'M5.5 11h3',
    'M10.5 14h3',
    'M15.5 10h3',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'The Quipu', end: true },
    { to: '/tie', label: 'Tie a knot' },
    { to: '/cords', label: 'Read the cords' },
    { to: '/loom', label: 'Lesson loom' },
    { to: '/untie', label: 'Untie' },
    { to: '/yearbook', label: 'Year book' },
    { to: '/about', label: 'About' },
  ],
};
