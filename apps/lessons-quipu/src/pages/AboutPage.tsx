import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  FADING,
  FRESHNESS_HALF_LIFE_DAYS,
  LESSON_DEADLINE_DAYS,
  MIN_PER_PERIOD,
  REPEAT_WINDOW_DAYS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-8 p-4 sm:p-6">
        <PageHeader title="About Lessons Quipu" />

        <Section title="What it does">
          <p className="text-sm leading-relaxed text-fg">
            Lessons Quipu is an incident lessons chronicle that keeps incidents, their contributing factors,
            the lessons drawn, and the follow-up actions together. Rather than counting incidents, it measures
            whether the organisation actually learned: repeat rate, lesson freshness, action closure, and
            time to restore.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold</Th>
                  <Th>Meaning</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td className="font-medium">Repeat window</Td>
                  <Td className="font-mono">{REPEAT_WINDOW_DAYS} days</Td>
                  <Td>Same (system, factor) in ≥ 2 incidents within window counts as a repeat.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Lesson freshness</Td>
                  <Td className="font-mono">
                    half-life {FRESHNESS_HALF_LIFE_DAYS}d · fading &lt; {FADING}
                  </Td>
                  <Td>Weight = 0.5^(days / 90); below 0.25 a lesson is proposed for a refresher.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Restore-time trend</Td>
                  <Td className="font-mono">≥ {MIN_PER_PERIOD} per quarter</Td>
                  <Td>Median and P90 (nearest rank) trend reported only with sufficient volume.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Unlearned deadline</Td>
                  <Td className="font-mono">{LESSON_DEADLINE_DAYS} days</Td>
                  <Td>Severity 1 or 2 incident with no adopted lesson within 30 days is unlearned.</Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="neutral" title="Process support">
          Supports blameless post-incident learning and reliability review processes; not legal, regulatory,
          or compliance advice.
        </Callout>
      </div>
    </AppShell>
  );
}
