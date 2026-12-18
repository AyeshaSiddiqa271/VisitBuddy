// End-to-end check in a real browser (installed Edge or Chrome, through playwright-core).
//
//   npm run test:e2e                                   -> http://localhost:3300 (run `npm run dev` or `npm start` first)
//   npm run test:e2e -- https://visitbuddy.vercel.app  -> the live site
//
// Needs ACCESS_CODE (read from .env.local if not set); signs in as the administrator (ADMIN_USERNAME, default maurice). Everything it creates is
// named "E2E ..." and deleted again at the end, even when a step fails.
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || process.env.E2E_URL || 'http://localhost:3300').replace(/\/$/, '');
let CODE = process.env.ACCESS_CODE;
if (!CODE && existsSync('.env.local')) {
  CODE = /^ACCESS_CODE=(.*)$/m.exec(readFileSync('.env.local', 'utf8'))?.[1]?.trim();
}
if (!CODE) {
  console.error('Set ACCESS_CODE (or put it in .env.local).');
  process.exit(2);
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const ADMIN = process.env.ADMIN_USERNAME || 'maurice';
const NAME = `E2E Kid ${Date.now().toString(36)}`;
const results = [];
const consoleErrors = [];

async function step(name, work) {
  const started = Date.now();
  try {
    await work();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, error: err?.message?.split('\n')[0] });
    console.log(`  FAIL  ${name}\n        ${err?.message?.split('\n')[0]}`);
    throw err;
  }
}

async function launch() {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
  for (const channel of [process.env.BROWSER_CHANNEL, 'msedge', 'chrome'].filter(Boolean)) {
    try {
      return await chromium.launch({ channel, args });
    } catch {
      // try the next browser
    }
  }
  throw new Error('No Edge or Chrome found. Install one, or set BROWSER_CHANNEL.');
}

const browser = await launch();
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['microphone'] };
const mum = await browser.newContext(phone);
const page = await mum.newPage();
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('dialog', (d) => d.accept()); // "Are you sure?" prompts
let visitUrl = '';
let memberUrl = '';

/** A fresh phone with no family code, like the wife's or the doctor's. */
async function stranger() {
  const context = await browser.newContext(phone);
  return { context, page: await context.newPage() };
}

console.log(`VisitBuddy E2E against ${BASE}\n`);
try {
  await step('landing page explains the app (no code needed)', async () => {
    const { context, page: visitor } = await stranger();
    await visitor.goto(`${BASE}/`);
    await visitor.waitForURL(`${BASE}/welcome`);
    await visitor.getByRole('heading', { level: 1, name: /Mum’s list goes to the doctor/ }).waitFor();
    for (const section of ['Nothing depends on one person’s memory', 'How a visit works', 'Your family’s records stay private']) {
      await visitor.getByRole('heading', { name: section }).waitFor();
    }
    await visitor.getByRole('link', { name: 'Open VisitBuddy' }).first().click();
    await visitor.waitForURL(`${BASE}/login`);
    await context.close();
  });

  await step('wrong code is refused', async () => {
    await page.goto(`${BASE}/login`);
    await page.fill('#access-code', 'definitely-wrong-code');
    await page.click('button[type=submit]');
    await page.getByRole('alert').filter({ hasText: 'Incorrect code' }).waitFor({ timeout: 10_000 });
  });

  await step('the administrator signs in with username and master code', async () => {
    await page.goto(`${BASE}/login`);
    await page.getByRole('button', { name: /Administrator/ }).click();
    await page.fill('#admin-username', ADMIN);
    await page.fill('#access-code', CODE);
    await page.click('button[type=submit]');
    await page.waitForURL(`${BASE}/`, { timeout: 15_000 });
  });

  await step('add a family member', async () => {
    await page.goto(`${BASE}/members/new`);
    await page.fill('#m-name', NAME);
    await page.selectOption('#m-relation', 'Son');
    await page.fill('#m-birth', '2019-05-10');
    await page.fill('#m-allergies', 'Penicillin');
    await page.click('button[type=submit]');
    await page.waitForURL(/\/members\/[0-9a-f-]{36}$/, { timeout: 15_000 });
    memberUrl = page.url();
    await page.getByRole('heading', { name: NAME, exact: true }).waitFor();
    // the side menu is part of the shared layout: it must list the new person without a reload
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.getByRole('link', { name: new RegExp(NAME) }).waitFor({ timeout: 10_000 });
    await menu.getByRole('button', { name: 'Close menu' }).click();
    await menu.waitFor({ state: 'detached' });
  });

  await step('add a profile photo', async () => {
    await page.getByTestId('photo-input').setInputFiles({ name: 'kid.png', mimeType: 'image/png', buffer: PNG });
    const img = page.locator('main img[src^="/api/members/"]').first();
    await img.waitFor({ timeout: 30_000 });
    const res = await page.request.get(BASE + (await img.getAttribute('src')));
    const type = res.headers()['content-type'] ?? '';
    if (res.status() !== 200 || !type.startsWith('image/jpeg')) throw new Error(`photo opened as ${res.status()} ${type}`);
    await page.getByRole('button', { name: 'Change photo' }).waitFor();
  });

  await step('the side menu lists the family with photos', async () => {
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    const link = menu.getByRole('link', { name: new RegExp(NAME) });
    await link.waitFor();
    if (!(await link.locator('img[src^="/api/members/"]').count())) throw new Error('no photo in the menu');
    await menu.getByRole('button', { name: 'Close menu' }).click();
    await menu.waitFor({ state: 'detached' });
  });

  await step('plan a visit with a checklist', async () => {
    await page.locator('main a[href^="/visits/new?member="]').first().click();
    await page.waitForURL(/\/visits\/new/);
    await page.fill('#v-doctor', 'Dr. E2E');
    await page.fill('#v-clinic', 'E2E Clinic');
    await page.fill('#v-reason', 'E2E fever check');
    const adders = page.locator('input[aria-label^="Add to"]');
    await adders.nth(0).fill('Can he go to school?');
    await adders.nth(0).press('Enter');
    await adders.nth(1).fill('Fever since Monday');
    await adders.nth(1).press('Enter');
    await adders.nth(2).fill('Insurance card');
    await page.click('button[type=submit]');
    await page.waitForURL(/\/visits\/[0-9a-f-]{36}$/, { timeout: 15_000 });
    visitUrl = page.url();
    await page.getByText('0 of 3 done').waitFor();
    await page.getByText('allergic to Penicillin').waitFor();
  });

  await step('tick an item and write the doctor’s answer', async () => {
    await page.getByRole('checkbox', { name: 'Can he go to school?' }).click();
    await page.getByText('1 of 3 done').waitFor();
    await page.getByLabel('Doctor’s answer to “Can he go to school?”').fill('Yes, after two days');
    await page.locator('#n-doctorSaid').click(); // blur saves the answer
  });

  await step('type visit notes (autosave)', async () => {
    await page.fill('#n-diagnosis', 'E2E viral throat infection');
    await page.fill('#n-medicines', 'Paracetamol syrup - 5 ml - every 6 hours - 3 days');
    await page.getByText('Saved', { exact: true }).waitFor({ timeout: 15_000 });
  });

  await step('save a photo of the prescription', async () => {
    await page
      .locator('input[type=file][accept="image/*"]')
      .setInputFiles({ name: 'prescription.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('link', { name: 'Prescription', exact: true }).waitFor({ timeout: 30_000 });
    const src = await page.locator('img[src^="/api/files/"]').first().getAttribute('src');
    const res = await page.request.get(BASE + src);
    if (res.status() !== 200) throw new Error(`opening the photo gave ${res.status()}`);
    const body = await res.body();
    if (!body.equals(PNG)) throw new Error('the stored photo is not the one uploaded');
  });

  await step('record the doctor (fake microphone) and save', async () => {
    await page.getByLabel('The doctor agreed to be recorded.').check();
    await page.getByRole('button', { name: 'Start recording' }).click();
    await page.getByText('Recording…').waitFor({ timeout: 10_000 });
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: 'Stop and save' }).click();
    await page.getByRole('link', { name: /^Visit recording/ }).waitFor({ timeout: 30_000 });
  });

  await step('scan a 2-page report with the in-app camera (fake camera)', async () => {
    await page.selectOption('#quick-kind', 'lab');
    await page.getByRole('button', { name: 'Scan with camera' }).click();
    const shutter = page.getByRole('button', { name: 'Take photo of this page' });
    await shutter.waitFor();
    await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0, null, { timeout: 15_000 });
    await shutter.click();
    await page.waitForTimeout(400);
    await shutter.click();
    await page.getByText('2 pages').waitFor();
    await page.getByRole('dialog', { name: 'Camera' }).getByRole('button', { name: 'Done', exact: true }).click();
    await page.getByRole('link', { name: 'Lab report', exact: true }).waitFor({ timeout: 30_000 });
    const href = await page.getByRole('link', { name: 'Lab report', exact: true }).getAttribute('href');
    const res = await page.request.get(BASE + href);
    const type = res.headers()['content-type'] ?? '';
    if (res.status() !== 200 || !type.includes('pdf')) throw new Error(`scan opened as ${res.status()} ${type}`);
    if (!(await res.body()).subarray(0, 5).toString().startsWith('%PDF')) throw new Error('scan is not a PDF');
  });

  await step('edit a paper’s details', async () => {
    await page.getByRole('button', { name: 'Edit details of Prescription' }).click();
    await page.getByLabel('Title').fill('Amoxicillin prescription');
    await page.getByLabel('Keywords for search').fill('antibiotic');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Amoxicillin prescription', exact: true }).waitFor({ timeout: 15_000 });
  });

  await step('the other phone sees the same visit', async () => {
    const dad = await browser.newContext(phone);
    const other = await dad.newPage();
    await other.goto(`${BASE}/login`);
    await other.getByRole('button', { name: /Administrator/ }).click();
    await other.fill('#admin-username', ADMIN);
    await other.fill('#access-code', CODE);
    await other.click('button[type=submit]');
    await other.waitForURL(`${BASE}/`);
    await other.goto(visitUrl);
    await other.getByText('1 of 3 done').waitFor();
    const answer = await other.getByLabel('Doctor’s answer to “Can he go to school?”').inputValue();
    if (answer !== 'Yes, after two days') throw new Error(`answer on the other phone: "${answer}"`);
    if ((await other.inputValue('#n-diagnosis')) !== 'E2E viral throat infection') throw new Error('notes missing');
    await dad.close();
  });

  let shareUrl = '';
  await step('share the visit: WhatsApp message + read-only link', async () => {
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const link = page.getByTestId('share-link');
    await link.waitFor({ timeout: 15_000 });
    shareUrl = await link.getAttribute('href');
    const wa = await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href');
    if (!wa.startsWith('https://wa.me/?text=')) throw new Error(wa);
    const text = decodeURIComponent(wa.slice('https://wa.me/?text='.length));
    for (const part of ['E2E viral throat infection', 'Penicillin', 'Yes, after two days', shareUrl]) {
      if (!text.includes(part)) throw new Error(`message is missing "${part}"`);
    }
  });

  await step('the link opens for someone without the code (read-only)', async () => {
    const { context, page: wife } = await stranger();
    await wife.goto(shareUrl);
    await wife.getByText('E2E viral throat infection').waitFor();
    await wife.getByText('Allergies: Penicillin').waitFor();
    if (await wife.locator('textarea, input').count()) throw new Error('the shared page should not be editable');
    const src = await wife.locator('img[src^="/s/"]').first().getAttribute('src');
    const res = await wife.request.get(BASE + src);
    if (res.status() !== 200 || !(await res.body()).equals(PNG)) throw new Error(`shared photo gave ${res.status()}`);
    const app = await wife.request.get(`${BASE}/api/files/${src.split('/').pop()}`);
    if (app.status() !== 401) throw new Error('the app itself must still need the code');
    await context.close();
  });

  await step('“Stop sharing” cancels the link', async () => {
    await page.getByRole('button', { name: 'Stop sharing (cancel all links)' }).click();
    await page.getByText('Sharing stopped').waitFor();
    const { context, page: wife } = await stranger();
    await wife.goto(shareUrl);
    await wife.getByText('This link no longer works').waitFor();
    await context.close();
  });

  await step('download the visit PDF', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15_000 }),
      page.getByRole('button', { name: 'PDF' }).click(),
    ]);
    if (!/^visit-.*\.pdf$/.test(download.suggestedFilename())) throw new Error(download.suggestedFilename());
  });

  await step('search finds the visit by its diagnosis', async () => {
    await page.goto(`${BASE}/records?q=${encodeURIComponent('e2e viral')}`);
    await page.getByText(/^1 result/).waitFor();
    await page.getByRole('link', { name: /Dr\. E2E/ }).waitFor();
  });

  await step('emergency card with QR code', async () => {
    await page.goto(memberUrl);
    await page.getByRole('link', { name: /Emergency card/ }).click();
    await page.waitForURL(/\/card$/);
    await page.getByText('Penicillin').first().waitFor();
    if (!(await page.locator('figure svg path').count())) throw new Error('no QR code');
    await page.getByRole('img', { name: `Photo of ${NAME}` }).waitFor();
    const cardUrl = await page.getByTestId('card-link').getAttribute('href');

    const { context, page: nurse } = await stranger();
    await nurse.goto(cardUrl);
    await nurse.getByRole('heading', { name: NAME }).waitFor();
    await nurse.getByText('Penicillin').waitFor();
    if (await nurse.getByText('E2E viral throat infection').count()) throw new Error('the card must not show visits');
    if (await nurse.locator('img').count()) throw new Error('the public card must not show the photo');

    await page.getByRole('button', { name: 'New QR code' }).click();
    await page.waitForFunction((old) => document.querySelector('[data-testid=card-link]')?.getAttribute('href') !== old, cardUrl);
    await nurse.goto(cardUrl);
    await nurse.getByText('This card is no longer valid').waitFor();
    await context.close();
  });

  await step('mark the visit done', async () => {
    await page.goto(visitUrl);
    await page.getByRole('button', { name: 'Mark visit done' }).click();
    await page.getByRole('button', { name: 'Mark as upcoming' }).waitFor();
  });
} catch {
  // reported by step(); still clean up below
} finally {
  try {
    await step('clean up (delete papers, visit, member and photo)', async () => {
      if (visitUrl) {
        await page.goto(visitUrl);
        for (;;) {
          const del = page.getByRole('button', { name: /^Delete .+/ }).first();
          if (!(await del.count())) break;
          await del.click();
          await page.waitForTimeout(1500);
        }
        await page.goto(visitUrl); // back to the top, clear of the fixed bars
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        await page.waitForURL(/\/members\/[0-9a-f-]{36}$/, { timeout: 15_000 });
      } else {
        await page.goto(`${BASE}/`);
        const link = page.getByRole('link', { name: new RegExp(NAME) });
        if (!(await link.count())) return;
        await link.first().click();
      }
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
      await page.getByRole('button', { name: 'Remove', exact: true }).click();
      await page.waitForURL(`${BASE}/`, { timeout: 15_000 });
    });
  } catch {
    // reported
  }
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
const relevantErrors = consoleErrors.filter((e) => !/Failed to load resource: the server responded with a status of 401/.test(e));
console.log(`\n${results.length - failed.length}/${results.length} steps passed`);
if (relevantErrors.length) console.log(`Browser console errors:\n  ${relevantErrors.join('\n  ')}`);
process.exit(failed.length || relevantErrors.length ? 1 : 0);
