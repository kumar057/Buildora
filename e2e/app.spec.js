import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ROUTES = ['/', '/dashboard', '/studio', '/estimator', '/projects', '/expenses', '/quotes', '/account'];
const USER = { id: '00000000-0000-0000-0000-00000000000a', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', user_metadata: {} };
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USER.id, exp: 4102444800 })}.sig`;
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

let errors;
let cloud;

test.beforeEach(async ({ page }) => {
  errors = [];
  cloud = null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.route('https://images.unsplash.com/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  // Supabase is simulated so tests never touch real accounts.
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = req.url();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const send = (body) => route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return send({});
    if (url.includes('/auth/v1/token')) return send({ access_token: TOKEN, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: USER });
    if (url.includes('/auth/v1/user')) return send(USER);
    if (url.includes('/rest/v1/workspaces')) {
      if (req.method() === 'GET') return send(cloud ? [cloud] : []);
      cloud = req.postDataJSON();
      return send([]);
    }
    return send({});
  });
});

test.afterEach(() => expect(errors).toEqual([]));

for (const route of ROUTES) {
  test(`${route} renders, fits the screen and passes axe`, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/#${route}`);
    await expect(page.locator('main h1')).toBeVisible();
    if (route === '/studio') await expect(page.locator('.studio canvas')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    await page.screenshot({ path: `screenshots/${info.project.name}${route.replace('/', '-')}.png` });
  });
}

test('estimate becomes a budget, expenses persist and export', async ({ page }) => {
  await page.goto('/#/estimator');
  await expect(page.getByTestId('total')).toHaveText('₹69,30,000');
  await page.getByRole('button', { name: 'Use as budget' }).click();
  await page.goto('/#/expenses');
  await page.getByLabel('Description').fill('Cement');
  await page.getByLabel('Amount (₹)').fill('30000');
  await page.getByRole('button', { name: 'Record expense' }).click();
  await page.reload();
  await expect(page.getByTestId('spent')).toHaveText('₹30,000');
  await expect(page.getByText('₹69,00,000 remaining')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('buildora-expenses.csv');
});

test('projects and quotations work', async ({ page }) => {
  await page.goto('/#/projects');
  await page.getByLabel('Project name').fill('Villa');
  await page.getByRole('button', { name: 'Add project' }).click();
  await page.getByLabel('Current stage').selectOption('Structure');
  await expect(page.getByText('Progress: 50%')).toBeVisible();
  await page.goto('/#/quotes');
  for (const [supplier, amount] of [['Alpha', '900'], ['Beta', '700']]) {
    await page.getByLabel('Supplier').fill(supplier);
    await page.getByLabel('Material or service').fill('Steel');
    await page.getByLabel('Quoted total (₹)').fill(amount);
    await page.getByRole('button', { name: 'Save quotation' }).click();
  }
  await expect(page.locator('li', { hasText: 'Beta' })).toContainText('Lowest');
});

test('home 3D house animates, pauses and can be dragged', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/');
  const house = page.locator('.hero-canvas');
  await expect(house.locator('canvas')).toBeVisible();
  await house.scrollIntoViewIfNeeded();
  const first = await house.screenshot();
  await page.waitForTimeout(1200);
  expect((await house.screenshot()).equals(first)).toBe(false);
  await page.getByRole('button', { name: 'Pause animation' }).click();
  await page.waitForTimeout(300);
  const still = await house.screenshot();
  await page.waitForTimeout(700);
  expect((await house.screenshot()).equals(still)).toBe(true);
  const box = await house.boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect((await house.screenshot()).equals(still)).toBe(false);
  await page.screenshot({ path: `screenshots/${test.info().project.name}-hero.png`, fullPage: true });
});

test('home 3D house respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/');
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible();
});

test('home page works without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) { return type.startsWith('webgl') ? null : original.call(this, type, ...rest); };
  });
  await page.goto('/#/');
  await expect(page.getByText('3D preview is unavailable')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore the 3D studio' })).toBeVisible();
});

test('studio controls respond', async ({ page }) => {
  await page.goto('/#/studio');
  for (const value of ['assembly', 'explode', 'tour', 'orbit', 'manual']) await page.getByLabel('Animation').selectOption(value);
  await page.getByLabel('View').selectOption('interior');
  await page.getByLabel('Lighting').selectOption('night');
  await page.getByLabel('Floors').selectOption('3');
  await page.getByLabel('Wall colour').fill('#aa5533');
  await page.getByLabel(/Rotate/).fill('180');
  await expect(page.getByText('Rotate: 180°')).toBeVisible();
  await page.getByRole('button', { name: 'Reset camera' }).click();
});

test('guest assistant is clearly labelled offline', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Ask Buildora' }).click();
  await page.getByLabel('Your question').fill('What will it cost?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Offline guide (not AI)')).toBeVisible();
});

test('sign in, AI reply, cloud backup, restore and sign out', async ({ page }) => {
  await page.route('**/api/chat', (r) => r.fulfill({ json: { answer: 'Mock AI answer' } }));
  await page.goto('/#/account');
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await page.getByRole('button', { name: 'Ask Buildora' }).click();
  await page.getByLabel('Your question').fill('Hello');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Mock AI answer')).toBeVisible();
  await page.getByRole('button', { name: 'Close assistant' }).click();
  await page.getByRole('button', { name: 'Save to cloud' }).click();
  await expect(page.getByText('Cloud backup saved.')).toBeVisible();
  expect(cloud.data.v2).toBeTruthy();
  await page.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('Workspace restored.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('password reset request and unknown route', async ({ page }) => {
  await page.goto('/#/account');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill(USER.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/reset link is on its way/)).toBeVisible();
  await page.goto('/#/nope');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('guest AI: anonymous session, five example questions, history, retry and clear', async ({ page }) => {
  const guest = { ...USER, email: undefined, is_anonymous: true };
  await page.route('**/auth/v1/signup', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ access_token: TOKEN, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: guest }) }));
  const asked = [];
  await page.route('**/api/chat', (r) => { asked.push(r.request().postDataJSON()); return r.fulfill({ contentType: 'text/plain; charset=utf-8', body: `## Mock reply ${asked.length}\n\n| Item | Cost |\n|---|---|\n| A | ₹1 |` }); });
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Ask Buildora' }).click();
  const questions = ['How much does a 1500 sq. ft. house cost in Hyderabad?', 'Suggest a modern bedroom design.', 'Give me a modular kitchen design.', 'How can I design a luxury living room?', 'Explain construction budgeting in Telugu.'];
  for (const [i, q] of questions.entries()) {
    await page.getByLabel('Your question').fill(q);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByRole('heading', { name: `Mock reply ${i + 1}`, exact: true })).toBeVisible();
  }
  expect(asked[1].history.length).toBe(2);
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Account' })).toBeAttached();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Mock reply 6' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `screenshots/chat-${test.info().project.name}.png` });
  await page.getByRole('button', { name: 'Clear chat' }).click();
  await expect(page.getByRole('button', { name: 'Suggest a modern bedroom design.' })).toBeVisible();
});
