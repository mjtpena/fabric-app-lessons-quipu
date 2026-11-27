import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Button,
  Card,
  Checkbox,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  TextArea,
} from '@x10/shared/ui';

import { FACTOR_LABELS } from '../domain/config';
import { createIncidentWithFactors } from '../domain/quipu';
import { FACTOR_KINDS, type FactorKind, type Schema } from '../model';

export function TieKnotPage() {
  const { store, me } = useApp<Schema>();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [system, setSystem] = useState('checkout-api');
  const [on, setOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = useState('2');
  const [minutesToRestore, setMinutesToRestore] = useState('35');
  const [summary, setSummary] = useState('');
  const [selectedFactors, setSelectedFactors] = useState<FactorKind[]>(['monitoring_gap']);
  const [actionTitle, setActionTitle] = useState('');
  const [actionDue, setActionDue] = useState(() => {
    const d = new Date(Date.now() + 14 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleFactor = (f: FactorKind) => {
    setSelectedFactors((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createIncidentWithFactors(store, me, {
        title,
        system,
        on: new Date(`${on}T12:00:00.000Z`).toISOString(),
        severity: Number(severity),
        minutesToRestore: Number(minutesToRestore),
        summary,
        factors: selectedFactors.map((factor) => ({ factor })),
        initialAction: actionTitle.trim()
          ? {
              title: actionTitle.trim(),
              dueOn: new Date(`${actionDue}T12:00:00.000Z`).toISOString(),
            }
          : undefined,
      });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record incident.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
        <PageHeader title="Tie a knot" />

        <Card className="p-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <InlineError error={error} />}

            <Field label="Incident title" htmlFor="inc-title">
              <Input
                id="inc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Checkout retry storm after config push"
                required
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="System" htmlFor="inc-system">
                <Input
                  id="inc-system"
                  value={system}
                  onChange={(e) => setSystem(e.target.value)}
                  placeholder="checkout-api"
                  required
                />
              </Field>
              <Field label="Date" htmlFor="inc-date">
                <Input
                  id="inc-date"
                  type="date"
                  value={on}
                  onChange={(e) => setOn(e.target.value)}
                  required
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Severity (1 = most severe)" htmlFor="inc-sev">
                <Select
                  id="inc-sev"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                >
                  <option value="1">Sev 1 · Critical</option>
                  <option value="2">Sev 2 · Major</option>
                  <option value="3">Sev 3 · Moderate</option>
                  <option value="4">Sev 4 · Minor</option>
                </Select>
              </Field>
              <Field label="Minutes to restore" htmlFor="inc-restore">
                <Input
                  id="inc-restore"
                  type="number"
                  min={1}
                  value={minutesToRestore}
                  onChange={(e) => setMinutesToRestore(e.target.value)}
                  required
                />
              </Field>
            </div>

            <Field label="Summary" htmlFor="inc-summary">
              <TextArea
                id="inc-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What happened and how service was restored"
              />
            </Field>

            <div className="space-y-2">
              <p className="text-sm font-medium text-fg">Contributing factors</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FACTOR_KINDS.map((f) => (
                  <div
                    key={f}
                    className="flex min-h-[40px] items-center rounded-md border border-border px-3 py-1.5 text-sm text-fg hover:bg-surface-2"
                  >
                    <Checkbox
                      label={FACTOR_LABELS[f]}
                      checked={selectedFactors.includes(f)}
                      onChange={() => toggleFactor(f)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Field label="Initial follow-up action (optional)" htmlFor="act-title">
                  <Input
                    id="act-title"
                    value={actionTitle}
                    onChange={(e) => setActionTitle(e.target.value)}
                    placeholder="Add canary alert for 5xx spike"
                  />
                </Field>
              </div>
              <Field label="Due date" htmlFor="act-due">
                <Input
                  id="act-due"
                  type="date"
                  value={actionDue}
                  onChange={(e) => setActionDue(e.target.value)}
                />
              </Field>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => navigate('/')}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Tying knot…' : 'Tie knot'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
