import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'lessons-quipu',
  title: 'Lessons Quipu',
  scenes: [
    {
      id: 'step-1',
      say: ['A year of incidents shouldn’t end as a flat list of titles — here it hangs as a knotted-cord quipu in winter light.'],
      run: async (h) => {
        await h.goto('/');
        await h.pause(1200);
      },
    },
    {
      id: 'step-2',
      say: ['Each pendant cord is one contributing factor; every knot is an incident sized by severity and spaced by real elapsed time.'],
      run: async (h) => {
        await h.pause(1000);
      },
    },
    {
      id: 'step-3',
      say: ['Glowing knots carry an adopted lesson. Dull, loose knots have none, and faint loops tie repeating causes together.'],
      run: async (h) => {
        await h.pause(1000);
      },
    },
    {
      id: 'step-4',
      say: ['Switching to the Severity lens dims minor incidents so critical and major knots stand out immediately.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Severity' }));
      },
    },
    {
      id: 'step-5',
      say: ['The System lens highlights repeating system-and-factor pairs that recurred within 180 days.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'System' }));
      },
    },
    {
      id: 'step-6',
      say: ['Today’s panel ranks what needs attention now: unlearned Sev 1–2 incidents, overdue actions, and fading lessons.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('button', { name: /Unlearned Sev/ }).first());
      },
    },
    {
      id: 'step-7',
      say: ['Clicking an item focuses its knot and opens the incident card with its factors, lessons, and open actions.'],
      run: async (h) => {
        await h.pause(1000);
      },
    },
    {
      id: 'step-8',
      say: ['View-as switches between the Reliability lead’s full chronicle and an Incident owner’s slice.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: /View as/i }).getByRole('radio', { name: 'Incident owner' }));
      },
    },
    {
      id: 'step-9',
      say: ['Switching back to Reliability lead restores the full nine-cord view.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: /View as/i }).getByRole('radio', { name: 'Reliability lead' }));
      },
    },
    {
      id: 'step-10',
      say: ['List view gives an accessible table of the exact same incidents per factor.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radio', { name: 'List' }));
      },
    },
    {
      id: 'step-11',
      say: ['Read the cords measures learning instead of counting incidents: 180-day repeat rate, action closure, and restore-time trends.'],
      run: async (h) => {
        await h.goto('/cords');
        await h.pause(1000);
      },
    },
    {
      id: 'step-12',
      say: ['In Lesson loom, reliability leads adopt or retire lessons, while freshness decays on a 90-day half-life.'],
      run: async (h) => {
        await h.goto('/loom');
        await h.pause(1000);
      },
    },
    {
      id: 'step-13',
      say: ['Untie tracks open follow-up actions by overdue bucket so subsidiary cords don’t stay frayed.'],
      run: async (h) => {
        await h.goto('/untie');
        await h.pause(1000);
      },
    },
    {
      id: 'step-14',
      say: ['Tie a knot records a new incident with its contributing factors and initial follow-up action in one step.'],
      run: async (h) => {
        await h.goto('/tie');
        await h.pause(1000);
      },
    },
    {
      id: 'step-15',
      say: ['And Year book prints the full chronicle for the annual reliability review.'],
      run: async (h) => {
        await h.goto('/yearbook');
        await h.pause(1000);
      },
    },
  ],
};
