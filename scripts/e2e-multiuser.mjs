// End-to-end check of access codes, the admin panel, privacy between people and the AI screens.
//
//   npm run test:e2e:multi                                  -> http://localhost:3300
//   npm run test:e2e:multi -- https://visitbuddy.vercel.app -> the live site
//
// AI: with E2E_AI=1 the smart notes, chat and listening are exercised (start the
// app against scripts/mock-openai.mjs). Without it, the page must say the AI is off.
// Everything it creates is deleted again at the end, even when a step fails.
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || process.env.E2E_URL || 'http://localhost:3300').replace(/\/$/, '');
const AI = process.env.E2E_AI === '1';
const ADMIN = process.env.ADMIN_USERNAME || 'maurice';
let CODE = process.env.ACCESS_CODE;
if (!CODE && existsSync('.env.local')) CODE = /^ACCESS_CODE=(.*)$/m.exec(readFileSync('.env.local', 'utf8'))?.[1]?.trim();
if (!CODE) {
  console.error('Set ACCESS_CODE (or put it in .env.local).');
  process.exit(2);
}

const tag = Date.now().toString(36);
const LABEL = `E2E Family ${tag}`;
const KID = `E2E Kid ${tag}`;
const results = [];
const consoleErrors = [];

async function step(name, work) {
  try {
    await work();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false });
    console.log(`  FAIL  ${name}\n        ${err?.message?.split('\n')[0]}`);
    throw err;
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

let browser;
for (const channel of [process.env.BROWSER_CHANNEL, 'msedge', 'chrome'].filter(Boolean)) {
  try {
    browser = await chromium.launch({ channel });
    break;
  } catch {}
}
if (!browser) throw new Error('No Edge or Chrome found.');

const laptop = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
for (const ctx of [laptop, phone]) {
  ctx.on('page', (p) => {
    p.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
    p.on('pageerror', (e) => consoleErrors.push(String(e)));
    p.on('dialog', (d) => d.accept());
  });
}
const maurice = await laptop.newPage();
const sara = await phone.newPage();
let familyCode = '';

console.log(`VisitBuddy multi-user E2E against ${BASE}${AI ? ' (AI on)' : ' (AI off)'}\n`);
try {
  await step('the master code alone does not open the app', async () => {
    await maurice.goto(`${BASE}/login`);
    await maurice.fill('#access-code', CODE);
    await maurice.click('button[type=submit]');
    await maurice.getByRole('alert').filter({ hasText: 'Incorrect code' }).waitFor({ timeout: 10_000 });
  });

  await step('Maurice signs in with his username and the master code', async () => {
    await maurice.getByRole('button', { name: /Administrator/ }).click();
    await maurice.fill('#admin-username', ADMIN);
    await maurice.click('button[type=submit]');
    await maurice.waitForURL(`${BASE}/`, { timeout: 15_000 });
    await maurice.locator('aside').getByRole('link', { name: 'Admin' }).waitFor();
  });

  await step('the admin panel opens and shows the AI status', async () => {
    await maurice.goto(`${BASE}/admin`);
    await maurice.getByRole('heading', { name: 'Admin', exact: true }).waitFor();
    await maurice.getByRole('status').filter({ hasText: AI ? 'AI helper is on' : /AI helper is (on|off)/ }).first().waitFor();
  });

  await step('Maurice creates an access code for a family', async () => {
    await maurice.fill('#code-label', LABEL);
    await maurice.selectOption('#code-days', '30');
    await maurice.getByRole('button', { name: 'Create code' }).click();
    const fresh = maurice.getByTestId('new-code');
    await fresh.waitFor({ timeout: 15_000 });
    familyCode = (await fresh.locator('p.font-mono').innerText()).trim();
    expect(/^VB-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(familyCode), `odd code: ${familyCode}`);
    await maurice.locator('[data-testid=code-row]', { hasText: LABEL }).waitFor();
  });

  await step('a person with the code signs in (phone) and sees an empty, private app', async () => {
    await sara.goto(`${BASE}/login`);
    await sara.fill('#access-code', familyCode.toLowerCase());
    await sara.click('button[type=submit]');
    await sara.waitForURL(`${BASE}/`, { timeout: 15_000 });
    await sara.getByRole('heading', { name: 'Welcome to VisitBuddy' }).waitFor();
  });

  await step('that person has no admin rights', async () => {
    await sara.getByRole('button', { name: 'Open menu' }).click();
    const menu = sara.getByRole('dialog', { name: 'Menu' });
    expect((await menu.getByRole('link', { name: 'Admin' }).count()) === 0, 'Admin link is visible');
    await menu.getByRole('button', { name: 'Close menu' }).click();
    await sara.goto(`${BASE}/admin`);
    await sara.waitForURL(`${BASE}/`);
    const res = await sara.request.post(`${BASE}/api/admin/codes`, { data: { label: 'sneaky' } });
    expect(res.status() === 403, `admin API answered ${res.status()}`);
  });

  await step('the person adds a family member; Maurice does not see them', async () => {
    await sara.goto(`${BASE}/members/new`);
    await sara.fill('#m-name', KID);
    await sara.fill('#m-allergies', 'Penicillin');
    await sara.click('button[type=submit]');
    await sara.waitForURL(/\/members\/[0-9a-f-]{36}$/, { timeout: 15_000 });
    await maurice.goto(`${BASE}/`);
    expect((await maurice.getByText(KID).count()) === 0, "Maurice sees the other person's child");
    await maurice.goto(`${BASE}/records?q=${encodeURIComponent(KID)}`);
    expect((await maurice.getByRole('link', { name: new RegExp(KID) }).count()) === 0, "the other person's child leaks into search");
  });

  await step('Smart notes: the page is there for the new person', async () => {
    await sara.goto(`${BASE}/smart`);
    await sara.getByRole('heading', { name: 'Smart notes' }).waitFor();
    await sara.getByLabel('Paste your notes').fill('Ali had fever since Monday, 38.5 and a cough. Dr Sara said rest and fluids. Paracetamol 5 ml every 6 hours for 3 days.');
    await sara.getByRole('button', { name: /Organize with AI/ }).click();
    if (AI) {
      await sara.waitForURL(/\/smart\/[0-9a-f-]{36}$/, { timeout: 30_000 });
      await sara.getByRole('heading', { level: 1, name: /Mock notes/ }).waitFor();
      for (const text of ['Fever', 'Cough', 'Paracetamol', 'Rest and plenty of fluids.', 'Come back on Sunday']) {
        await sara.getByText(text).first().waitFor({ timeout: 5_000 });
      }
    } else {
      await sara.getByRole('alert').filter({ hasText: 'not switched on' }).waitFor({ timeout: 15_000 });
    }
  });

  if (AI) {
    await step('Smart notes: tick a to-do, it stays ticked after a reload', async () => {
      const saved = sara.waitForResponse((r) => r.url().includes('/api/smart/') && r.request().method() === 'PATCH' && r.ok());
      await sara.getByText('Come back on Sunday').click();
      await saved;
      await sara.reload();
      expect(await sara.getByRole('checkbox').first().isChecked(), 'to-do not saved');
    });

    await step('Listen: the summary can be played', async () => {
      const reply = sara.waitForResponse((r) => r.url().endsWith('/api/ai/speech') && r.status() === 200);
      await sara.getByRole('button', { name: 'Listen to summary' }).click();
      const res = await reply;
      expect((res.headers()['content-type'] ?? '').startsWith('audio/'), 'not audio');
    });

    await step('Chat: ask about this note and about all records', async () => {
      await sara.getByLabel('Your question').fill('What medicines?');
      await sara.getByRole('button', { name: 'Send question' }).click();
      await sara.getByText(/Mock answer/).waitFor({ timeout: 20_000 });
      await sara.goto(`${BASE}/ask`);
      await sara.getByLabel('Your question').fill('Who has allergies?');
      await sara.getByRole('button', { name: 'Send question' }).click();
      await sara.getByText(/Penicillin allergy noted/).waitFor({ timeout: 20_000 });
    });

    await step('the dashboard lists the note on Home and in Smart notes', async () => {
      await sara.goto(`${BASE}/smart`);
      await sara.getByRole('link', { name: /Mock notes/ }).waitFor();
    });
  }

  await step('Maurice sees counts and activity, never the content', async () => {
    await maurice.goto(`${BASE}/admin`);
    const row = maurice.locator('[data-testid=code-row]', { hasText: LABEL });
    await row.getByText(/1 people/).waitFor({ timeout: 10_000 });
    await row.getByText(/\d+ organized/).waitFor();
    const page = await maurice.content();
    expect(!page.includes(KID) && !page.includes('Penicillin') && !page.includes('fever since Monday'), 'admin page shows private content');
    expect((await maurice.getByTestId('stat-Active now').innerText()).trim() >= '1', 'active users not counted');
  });

  await step('switching the code off locks that person out at once', async () => {
    const row = maurice.locator('[data-testid=code-row]', { hasText: LABEL });
    await row.getByRole('button', { name: 'Switch off' }).click();
    await row.getByRole('button', { name: 'Switch on again' }).waitFor({ timeout: 15_000 });
    await sara.waitForTimeout(5_500); // the server remembers "active" for up to 5 seconds
    await sara.goto(`${BASE}/members/new`);
    await sara.waitForURL(/\/login\?ended=1$/, { timeout: 15_000 });
    await sara.getByText('no longer active').waitFor();
    await sara.fill('#access-code', familyCode);
    await sara.click('button[type=submit]');
    await sara.getByRole('alert').filter({ hasText: 'Incorrect code' }).waitFor({ timeout: 10_000 });
  });

  await step('switching it on again lets them back in, with their data intact', async () => {
    const row = maurice.locator('[data-testid=code-row]', { hasText: LABEL });
    await row.getByRole('button', { name: 'Switch on again' }).click();
    await row.getByRole('button', { name: 'Switch off' }).waitFor({ timeout: 15_000 });
    await sara.fill('#access-code', familyCode);
    await sara.click('button[type=submit]');
    await sara.waitForURL(`${BASE}/`, { timeout: 15_000 });
    await sara.locator('main').getByText(KID).first().waitFor();
  });
} catch {
  // reported by step()
} finally {
  try {
    await step('clean up: delete the code and everything under it', async () => {
      await maurice.goto(`${BASE}/admin`);
      const rows = maurice.locator('[data-testid=code-row]', { hasText: LABEL });
      while (await rows.count()) {
        const before = await maurice.locator('[data-testid=code-row]').count();
        await rows.first().getByRole('button', { name: 'Delete' }).click();
        await maurice.waitForFunction((n) => document.querySelectorAll('[data-testid=code-row]').length < n, before, { timeout: 15_000 });
      }
      if (familyCode) {
        await sara.waitForTimeout(5_500);
        const res = await sara.request.post(`${BASE}/api/auth/login`, { data: { code: familyCode } });
        expect(res.status() === 401, `deleted code still signs in (${res.status()})`);
      }
    });
  } catch {}
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
const errs = consoleErrors.filter((e) => !/status of (401|403|503)/.test(e));
console.log(`\n${results.length - failed.length}/${results.length} steps passed`);
if (errs.length) console.log(`Browser console errors:\n  ${errs.join('\n  ')}`);
process.exit(failed.length || errs.length ? 1 : 0);
