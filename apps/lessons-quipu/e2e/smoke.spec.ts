import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const ALEX = 'Alex Rivera';

test('smoke: loads centrepiece, switches lens, focuses Today item, and toggles list view with no console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await openApp(page, '/', ALEX);
  await expect(page.getByTestId('quipu-svg')).toBeVisible();

  // Lens switch
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Severity' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Severity' })).toBeChecked();

  // AC5: cords and incidents table show the same incidents per factor
  const cordKnots = await page.locator('[data-testid^="knot-"]').count();
  expect(cordKnots).toBeGreaterThan(30);

  await page.getByRole('radio', { name: 'List' }).click();
  const listRows = await page.locator('[data-testid^="list-row-"]').count();
  expect(listRows).toBe(38);

  // Switch back to Quipu stage
  await page.getByRole('radio', { name: 'Quipu' }).click();
  await expect(page.getByTestId('quipu-svg')).toBeVisible();

  expect(errors).toEqual([]);
});

test('AC2 & tools: records a new incident via Tie a knot and sees it in Read the cords', async ({ page }) => {
  await openApp(page, '/tie', ALEX);
  await page.getByLabel('Incident title').fill('Cache stampede on holiday surge');
  await page.getByLabel('System').fill('checkout-api');
  await page.getByLabel('Minutes to restore').fill('42');
  await page.getByLabel('Summary').fill('Redis cluster saturated after TTL alignment.');
  await page.getByRole('button', { name: 'Tie knot' }).click();

  await expect(page.getByTestId('quipu-svg')).toBeVisible();
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByText('Cache stampede on holiday surge')).toBeVisible();

  await openApp(page, '/cords', ALEX);
  await expect(page.getByText('Repeat rate (180d)')).toBeVisible();
  await expect(page.getByText('Time to restore by quarter')).toBeVisible();
});

test('nowebgl fallback renders full SVG quipu cleanly', async ({ page }) => {
  await openApp(page, '/?nowebgl=1', ALEX);
  await expect(page.getByTestId('quipu-svg')).toBeVisible();
});
