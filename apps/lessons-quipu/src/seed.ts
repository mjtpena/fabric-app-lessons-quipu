import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import {
  FACTOR_KINDS,
  LESSON_KINDS,
  type FactorKind,
  type Incident,
  type LessonKind,
  type Schema,
} from './model';

const MS_PER_DAY = 86_400_000;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * MS_PER_DAY).toISOString();
}

const SYSTEMS = [
  'checkout-api',
  'ledger-core',
  'auth-gateway',
  'warehouse-sync',
  'notify-bus',
  'search-index',
  'billing-batch',
] as const;

const OWNERS = [
  { sub: 'demo-user', name: 'Sam Taylor' },
  { sub: 'demo-owner-2', name: 'Priya Nair' },
  { sub: 'demo-owner-3', name: 'Devon Brooks' },
] as const;

const INCIDENT_TEMPLATES: { title: string; summary: string }[] = [
  { title: 'Checkout latency spike during peak', summary: 'P99 response crossed 4s after queue saturation on worker pool.' },
  { title: 'Ledger reconciliation batch stalled', summary: 'Nightly posting job hung on lock contention for 70 minutes.' },
  { title: 'Token refresh failures on edge', summary: 'Clock skew on signing key rotation rejected valid sessions.' },
  { title: 'Warehouse inventory sync lag', summary: 'Delta feed fell 45 minutes behind after schema field addition.' },
  { title: 'Notification webhook retry storm', summary: 'Backoff cap missing when downstream partner returned 503.' },
  { title: 'Search index shard rebalance', summary: 'Node eviction triggered cascading shard recovery.' },
  { title: 'Billing invoice PDF queue backlog', summary: 'Worker memory ceiling caused repeated container restarts.' },
  { title: 'Alert silence masked checkout errors', summary: 'Maintenance window rule stayed active past deployment.' },
  { title: 'Feature flag default flipped in prod', summary: 'Config merge overwrote regional timeout threshold.' },
  { title: 'Primary replica failover delay', summary: 'DNS TTL prevented connection pool from draining promptly.' },
];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rand = mulberry32(12052026);
  const incRepo = store.repo('Incident');
  const facRepo = store.repo('ContributingFactor');
  const lesRepo = store.repo('Lesson');
  const actRepo = store.repo('ActionItem');

  const incidents: Incident[] = [];

  for (let i = 0; i < 38; i++) {
    const daysBack = Math.round(345 - i * 9.1);
    const isSecondHalf = daysBack < 175;
    const tpl = INCIDENT_TEMPLATES[i % INCIDENT_TEMPLATES.length];
    const owner = OWNERS[i % OWNERS.length];

    let system: string = SYSTEMS[i % SYSTEMS.length];
    let severity = i < 4 ? 1 : i % 3 === 0 ? 2 : i % 2 === 0 ? 3 : 4;
    let title = `${tpl.title} (#${i + 1})`;

    if (i === 20 || i === 26 || i === 33) {
      system = 'checkout-api';
      severity = i === 26 ? 2 : 3;
      title =
        i === 20
          ? 'Checkout alert silence hid 5xx burst'
          : i === 26
            ? 'Checkout synthetic probe missed timeout'
            : 'Checkout error-budget burn unalerted';
    }
    if (i === 24 || i === 31) {
      system = 'ledger-core';
      severity = 2;
      title =
        i === 24
          ? 'Ledger timeout config reverted on deploy'
          : 'Ledger batch size flag pushed without canary';
    }

    const baseRestore = isSecondHalf ? 24 : 68;
    const sevMultiplier = severity === 1 ? 2.1 : severity === 2 ? 1.4 : severity === 3 ? 1.0 : 0.65;
    const minutesToRestore = Math.max(8, Math.round(baseRestore * sevMultiplier * (0.75 + rand() * 0.5)));

    const created = await incRepo.create({
      title,
      on: daysAgo(ctx.now, daysBack),
      severity,
      system,
      minutesToRestore,
      summary: tpl.summary,
      ownerSub: owner.sub,
      ownerName: owner.name,
    });
    incidents.push(created);

    let primaryFactor: FactorKind = FACTOR_KINDS[i % FACTOR_KINDS.length];
    if (i === 20 || i === 26 || i === 33) primaryFactor = 'monitoring_gap';
    if (i === 24 || i === 31) primaryFactor = 'config_change';

    await facRepo.create({
      incidentId: created.id,
      factor: primaryFactor,
      note: i % 3 === 0 ? 'Confirmed during post-incident timeline review.' : null,
      ownerSub: owner.sub,
    });

    if (i % 4 === 1) {
      const secondFactor = FACTOR_KINDS[(i + 3) % FACTOR_KINDS.length];
      if (secondFactor !== primaryFactor) {
        await facRepo.create({
          incidentId: created.id,
          factor: secondFactor,
          note: 'Secondary amplifier during recovery.',
          ownerSub: owner.sub,
        });
      }
    }
  }

  const unlearnedIndices = new Set([2, 6, 26]);
  let adoptedCount = 0;
  let fadingCount = 0;
  let retiredCount = 0;

  for (let i = 0; i < 52; i++) {
    const incIdx = i < 38 ? i : (i - 38) * 2 + 1;
    const inc = incidents[incIdx];
    const kind: LessonKind = LESSON_KINDS[i % LESSON_KINDS.length];

    let status: 'proposed' | 'adopted' | 'retired' = 'proposed';
    let adoptedOn: string | null = null;
    let lastCitedOn: string | null = null;
    let citations = 0;

    if (!unlearnedIndices.has(incIdx) && adoptedCount < 31) {
      status = 'adopted';
      adoptedCount++;
      const incAgeDays = Math.max(5, Math.round((ctx.now.getTime() - Date.parse(inc.on)) / MS_PER_DAY));
      const adoptOffset = Math.min(12, Math.max(1, Math.floor(incAgeDays / 4)));
      adoptedOn = daysAgo(ctx.now, Math.max(1, incAgeDays - adoptOffset));

      if (fadingCount < 6 && incAgeDays > 210) {
        fadingCount++;
        lastCitedOn = daysAgo(ctx.now, 195 + fadingCount * 11);
        citations = 1;
      } else {
        lastCitedOn = daysAgo(ctx.now, Math.min(85, Math.max(4, Math.round(rand() * 75))));
        citations = 2 + Math.floor(rand() * 6);
      }
    } else if (!unlearnedIndices.has(incIdx) && retiredCount < 6) {
      status = 'retired';
      retiredCount++;
      adoptedOn = daysAgo(ctx.now, 240);
      lastCitedOn = daysAgo(ctx.now, 220);
      citations = 1;
    }

    await lesRepo.create({
      incidentId: inc.id,
      text: `${kind === 'detect' ? 'Alert on' : kind === 'prevent' ? 'Guard' : kind === 'respond' ? 'Runbook for' : 'Brief stakeholders on'} ${inc.system} ${FACTOR_KINDS[incIdx % FACTOR_KINDS.length].replace('_', ' ')} drift (#${i + 1}).`,
      kind,
      status,
      adoptedOn,
      lastCitedOn,
      citations,
      ownerSub: inc.ownerSub,
    });
  }

  for (let i = 0; i < 71; i++) {
    const inc = incidents[i % incidents.length];
    const owner = OWNERS[i % OWNERS.length];

    let status: 'open' | 'done' | 'dropped' = 'done';
    let dueOn = daysAgo(ctx.now, 30 + (i % 120));
    let doneOn: string | null = daysAgo(ctx.now, 32 + (i % 120));

    if (i < 9) {
      status = 'open';
      doneOn = null;
      const overdueDays = i < 3 ? 8 + i * 7 : i < 6 ? 40 + (i - 3) * 16 : 98 + (i - 6) * 20;
      dueOn = daysAgo(ctx.now, overdueDays);
    } else if (i < 17) {
      status = 'open';
      doneOn = null;
      dueOn = daysAgo(ctx.now, -(10 + (i - 9) * 5));
    } else if (i < 22) {
      status = 'dropped';
      doneOn = null;
    } else if (i % 4 === 0) {
      const base = 20 + (i % 90);
      dueOn = daysAgo(ctx.now, base + 9);
      doneOn = daysAgo(ctx.now, base);
    }

    await actRepo.create({
      incidentId: inc.id,
      title: `Follow-up ${i + 1}: tighten ${inc.system} safeguard`,
      assigneeSub: owner.sub,
      assigneeName: owner.name,
      dueOn,
      doneOn,
      status,
      ownerSub: owner.sub,
    });
  }
}
