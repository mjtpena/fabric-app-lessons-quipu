# Lessons Quipu

A chronicle that keeps incidents, their contributing factors, the lessons drawn, and the follow-up actions together — measuring learning rather than counting incidents: repeat rate, lesson freshness, action closure, and time to restore.

![Screenshot](apps/lessons-quipu/docs/screenshot.png)


## This repository

```text
apps/lessons-quipu/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

After a year of incidents the review is usually a flat list of titles. Nobody can say which causes keep coming back, whether lessons were ever adopted, or whether follow-up actions closed, so the same failure arrives again in November. Lessons Quipu supports blameless post-incident learning and reliability review processes (inspired by SRE postmortem culture and ISO 22301 continual improvement); it supports the process and is not legal or compliance advice.

## What it looks like

A knotted-cord quipu hanging from a turned wooden dowel in raking light: nine calm mineral-dyed pendant cords represent the nine contributing factors, and knots along each cord mark incidents in real elapsed time, sized by severity and glowing when a lesson is adopted. Lenses (`Factor`, `Severity`, `System`, `Lesson status`, `Quarter`), View-as (`Reliability lead` / `Incident owner`), Today panel, and an accessible List view share the same underlying data. Tools: **Tie a knot**, **Read the cords**, **Lesson loom**, **Untie**, and **Year book**. Pure SVG renderer with reduced-motion support.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a Fabric capacity workspace
- Workspace Edit permission
- Node.js 20+

## Run locally

```bash
npm install
npm run dev -w @x10/lessons-quipu
```

`npm run dev` runs in demo mode with deterministic seed data and a persona switcher. Use `npm run dev:fabric -w @x10/lessons-quipu` to run against a local Rayfin Fabric backend.

## Deploy

```bash
cd apps/lessons-quipu
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -w @x10/lessons-quipu -- --admin-email you@org.com
```

The first persona (`Reliability lead`) is the admin role; in Fabric mode, assign admin in the `Person` table.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `Incident` | Incident record, severity, system, restore time | Read: authenticated; Write: `claims.sub.eq(item.ownerSub)` |
| `ContributingFactor` | Factor tag per incident (9 enum values) | Read: authenticated; Write: `claims.sub.eq(item.ownerSub)` |
| `Lesson` | Drafted, adopted, or retired lesson + citations | Read: authenticated; Write: `claims.sub.eq(item.ownerSub)` |
| `ActionItem` | Follow-up action, due date, closure status | Read: authenticated; Write: `claims.sub.eq(item.ownerSub)` |

Domain rules (`src/domain/rules.ts` & `src/domain/config.ts`):
- **Repeat rate**: same `(system, factor)` in ≥ 2 incidents within `180` days.
- **Lesson freshness**: `0.5^(daysSince / 90)`; below `0.25` is fading.
- **Action closure**: on-time rate, late-done median, open overdue buckets (`1–30`, `31–90`, `>90` days).
- **Restore time**: median and P90 (nearest rank) per severity and quarter; trend withheld if `< 5` incidents per period.
- **Unlearned**: Sev 1–2 incident with no adopted lesson within `30` days.

## Known limits

- Admin-only adoption/retirement and separation of duties (an incident or lesson owner cannot adopt their own lesson) are enforced in `src/domain/quipu.ts`, as Rayfin row policies cannot express cross-entity owner checks.

## Later

- Slack/Teams webhook digest for fading lessons and overdue subsidiary cords.
- Exportable CSV/JSON archive of the annual chronicle.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 12.5 – Lessons Quipu

**Blurb:** Built by Datachain Consulting for AI at Work, Lessons Quipu turns a year of incident postmortems into a knotted-cord chronicle. Nine pendant cords track contributing factors in real elapsed time, glowing where lessons are adopted and looping where causes repeat within 180 days. Teams measure repeat rate, 90-day lesson freshness decay, overdue action buckets, and restore-time trends — proving whether the organisation actually learned, not just how many incidents occurred.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
