// Read-only checks of the public site. No accounts are created and nothing is written.
import { test, expect } from '@playwright/test';

const errors = [];
const failures = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  failures.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', (r) => failures.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) failures.push(`${r.url()} ${r.status()}`); });
});
test.afterEach(() => { expect(failures).toEqual([]); expect(errors).toEqual([]); });

test('public home page, 3D house and photography load without a Vercel login', async ({ page }, info) => {
  const response = await page.goto('/', { waitUntil: 'networkidle' });
  expect(response.status()).toBe(200);
  expect(new URL(page.url()).hostname).toBe('buildora-dkws.vercel.app');
  const house = page.locator('.hero-canvas');
  await expect(house.locator('canvas')).toBeVisible();
  const first = await house.screenshot();
  await page.waitForTimeout(1500);
  expect((await house.screenshot()).equals(first)).toBe(false);
  await page.getByRole('button', { name: 'Pause animation' }).click();
  for (const image of await page.locator('.gallery img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await page.locator('.hero > img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `screenshots/prod-${info.project.name}.png`, fullPage: true });
});

test('every route and the guest tools work', async ({ page }) => {
  for (const route of ['dashboard', 'studio', 'estimator', 'projects', 'expenses', 'quotes', 'account']) {
    await page.goto(`/#/${route}`);
    await expect(page.locator('main h1')).toBeVisible();
  }
  await page.goto('/#/studio');
  await expect(page.locator('.studio canvas')).toBeVisible();
  await page.goto('/#/estimator');
  await page.getByRole('button', { name: 'Verify on server' }).click();
  await expect(page.getByText('Server calculation: ₹69,30,000')).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'Ask Buildora' }).click();
  await page.getByLabel('Your question').fill('cement');
  // Read-only: the question is not sent, so no guest account or AI usage is created.
  await expect(page.getByLabel('Your question')).toHaveValue('cement');
});

test('AI endpoint refuses anonymous requests', async ({ request }) => {
  expect((await request.post('/api/chat', { data: { question: 'hi' } })).status()).toBe(401);
});
