import type { FactorKind, LessonKind } from '../model';

/** Rule 1: Two incidents with the same (system, factor) within this many days count as a repeat. */
export const REPEAT_WINDOW_DAYS = 180;

/** Rule 2: Half-life (days) for lesson freshness decay: 0.5^(days / FRESHNESS_HALF_LIFE_DAYS). */
export const FRESHNESS_HALF_LIFE_DAYS = 90;

/** Rule 2: Below this weight (< 0.25) an adopted lesson is fading and proposed for a refresher. */
export const FADING = 0.25;

/** Rule 4: Minimum incidents per period required before reporting a restore-time trend. */
export const MIN_PER_PERIOD = 5;

/** Rule 5: Severity 1 or 2 incident with no adopted lesson within this many days is unlearned. */
export const LESSON_DEADLINE_DAYS = 30;

export const FACTOR_LABELS: Record<FactorKind, string> = {
  config_change: 'Config change',
  capacity: 'Capacity',
  dependency: 'Dependency',
  monitoring_gap: 'Monitoring gap',
  process_gap: 'Process gap',
  handoff: 'Handoff',
  data_quality: 'Data quality',
  security: 'Security',
  deploy_tooling: 'Deploy tooling',
};

/** Nine calm mineral/dyed-wool tones for the nine pendant cords (no red+green pairing). */
export const FACTOR_COLORS: Record<FactorKind, { light: string; dark: string }> = {
  config_change: { light: '#7b4b7a', dark: '#c78ec6' },
  capacity: { light: '#4a6b82', dark: '#82adc9' },
  dependency: { light: '#8b6844', dark: '#c9a377' },
  monitoring_gap: { light: '#9a5468', dark: '#d6899f' },
  process_gap: { light: '#5c6b73', dark: '#98aab4' },
  handoff: { light: '#7a628a', dark: '#b49ac7' },
  data_quality: { light: '#4d7373', dark: '#7fb3b3' },
  security: { light: '#68598a', dark: '#a696cc' },
  deploy_tooling: { light: '#8c6d53', dark: '#c4a285' },
};

export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  detect: 'Detect',
  respond: 'Respond',
  prevent: 'Prevent',
  communicate: 'Communicate',
};

export const SEVERITY_LABELS: Record<number, string> = {
  1: 'Sev 1 · Critical',
  2: 'Sev 2 · Major',
  3: 'Sev 3 · Moderate',
  4: 'Sev 4 · Minor',
};
