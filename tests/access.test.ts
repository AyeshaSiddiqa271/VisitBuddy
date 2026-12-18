import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adminOverview,
  authenticateCode,
  clearAccessCaches,
  countAiUse,
  createAccessCode,
  deleteAccessCode,
  isWorkspaceActive,
  listAccessCodes,
  normalizeCode,
  statusOf,
  touchActivity,
  updateAccessCode,
  type AccessCode,
} from '@/lib/server/access';
import { createMember, createVisit } from '@/lib/server/family';
import { createVisitShare, findSharedVisit } from '@/lib/server/sharing';
import { readData, runInWorkspace } from '@/lib/server/store';
import { useMemoryStore } from './helpers/memory-store';

let store: ReturnType<typeof useMemoryStore>;
before(() => {
  process.env.AUTH_SECRET = 's'.repeat(40);
  process.env.ACCESS_CODE = 'master-code-for-tests';
});
after(() => {
  delete process.env.AUTH_SECRET;
  delete process.env.ACCESS_CODE;
});
beforeEach(() => {
  store = useMemoryStore();
});
afterEach(() => store.reset());

describe('access codes', () => {
  it('creates a readable code that signs in once, ignoring case, dashes and spaces', async () => {
    const { id, code } = await createAccessCode({ label: 'Aunt Sara', days: 0 });
    assert.match(code, /^VB-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.deepEqual(await authenticateCode(code), { wid: id });
    assert.deepEqual(await authenticateCode(code.toLowerCase().replace(/-/g, ' ')), { wid: id });
    assert.equal(normalizeCode('vb-ab12 cd34'), 'VBAB12CD34');
  });

  it('refuses wrong, empty and non-text codes', async () => {
    await createAccessCode({ label: 'A' });
    for (const bad of ['', 'VB-AAAA-BBBB-CCCC', 'x', undefined, 42, { code: 1 }]) {
      assert.equal(await authenticateCode(bad), null);
    }
  });

  it('does not store the code in the clear', async () => {
    const { code } = await createAccessCode({ label: 'Hidden' });
    const stored = store.dump().find((d) => d.path.endsWith('access.json'))!.text;
    assert.ok(!stored.includes(code));
    assert.ok(!stored.includes(normalizeCode(code)));
    // ...but the administrator can still copy it later.
    assert.equal((await listAccessCodes())[0].code, code);
  });

  it('validates the name and the lifetime', async () => {
    await assert.rejects(createAccessCode({ label: '  ' }), /name/);
    await assert.rejects(createAccessCode({ label: 'x'.repeat(61) }), /too long/);
    await assert.rejects(createAccessCode({ label: 'A', days: 3 }), /Choose how long/);
    const { id } = await createAccessCode({ label: 'A', days: 30 });
    const entry = (await listAccessCodes()).find((c) => c.id === id)!;
    assert.ok(entry.expiresAt && Date.parse(entry.expiresAt) > Date.now());
  });

  it('switching a code off locks the person out; switching on restores it', async () => {
    const { id, code } = await createAccessCode({ label: 'A' });
    assert.equal(await isWorkspaceActive(id), true);
    await updateAccessCode(id, { revoked: true });
    assert.equal(await isWorkspaceActive(id), false);
    assert.equal(await authenticateCode(code), null);
    await updateAccessCode(id, { revoked: false });
    assert.equal(await isWorkspaceActive(id), true);
    assert.deepEqual(await authenticateCode(code), { wid: id });
  });

  it('an expired code is not active', () => {
    const entry = { revoked: false, expiresAt: new Date(Date.now() - 1000).toISOString() } as AccessCode;
    assert.equal(statusOf(entry), 'expired');
    assert.equal(statusOf({ ...entry, expiresAt: null }), 'active');
    assert.equal(statusOf({ ...entry, expiresAt: null, revoked: true }), 'revoked');
  });

  it('an unknown workspace is not active, the administrator always is', async () => {
    assert.equal(await isWorkspaceActive('nosuchone1'), false);
    assert.equal(await isWorkspaceActive('admin'), true);
  });
});

describe('every code has its own private workspace', () => {
  it('keeps records apart, even for the same names', async () => {
    const a = await createAccessCode({ label: 'A' });
    const b = await createAccessCode({ label: 'B' });
    await runInWorkspace(a.id, () => createMember({ name: 'Ali' }));
    await runInWorkspace(b.id, () => createMember({ name: 'Zara' }));
    const adminSees = (await readData()).members;
    const aSees = (await runInWorkspace(a.id, () => readData())).members;
    const bSees = (await runInWorkspace(b.id, () => readData())).members;
    assert.deepEqual(adminSees, []);
    assert.deepEqual(aSees.map((m) => m.name), ['Ali']);
    assert.deepEqual(bSees.map((m) => m.name), ['Zara']);
  });

  it('cannot reach another workspace\'s member by id', async () => {
    const a = await createAccessCode({ label: 'A' });
    const b = await createAccessCode({ label: 'B' });
    const ali = await runInWorkspace(a.id, () => createMember({ name: 'Ali' }));
    await assert.rejects(runInWorkspace(b.id, () => createVisit({ memberId: ali.id, dateTime: '2026-12-06T10:00' })), /not found/);
  });

  it('share links open only from their own workspace and die with the code', async () => {
    const a = await createAccessCode({ label: 'A' });
    const link = await runInWorkspace(a.id, async () => {
      const m = await createMember({ name: 'Ali' });
      const v = await createVisit({ memberId: m.id, dateTime: '2026-12-06T10:00' });
      return createVisitShare(v.id, 7);
    });
    assert.equal((await findSharedVisit(link.token))?.member.name, 'Ali');
    await updateAccessCode(a.id, { revoked: true });
    assert.equal(await findSharedVisit(link.token), null, 'a switched-off code stops its links too');
  });

  it('deleting a code removes its data and files', async () => {
    const a = await createAccessCode({ label: 'A' });
    const path = `uploads/${crypto.randomUUID()}/x.jpg`;
    store.addUpload(path);
    await runInWorkspace(a.id, async () => {
      const { addFile } = await import('@/lib/server/family');
      const m = await createMember({ name: 'Ali' });
      await addFile({ pathname: path, memberId: m.id, kind: 'lab', title: 'Blood test' });
    });
    await deleteAccessCode(a.id);
    assert.ok(store.removed.includes(path));
    assert.equal((await runInWorkspace(a.id, () => readData())).members.length, 0);
    assert.equal((await listAccessCodes()).length, 0);
    await assert.rejects(deleteAccessCode(a.id), /not found/);
  });
});

describe('usage numbers', () => {
  it('count sign-ins, activity and AI use, but hold no text', async () => {
    const { id, code } = await createAccessCode({ label: 'A' });
    await authenticateCode(code);
    clearAccessCaches();
    await touchActivity(id, 'Planned a visit');
    await countAiUse(id, 'organize');
    await countAiUse(id, 'chat');
    const [entry] = await listAccessCodes();
    assert.equal(entry.usage.logins, 1);
    assert.equal(entry.usage.organize, 1);
    assert.equal(entry.usage.chat, 1);
    assert.ok(entry.usage.lastActiveAt);
    const overview = await adminOverview();
    assert.equal(overview.totals.codes, 1);
    assert.equal(overview.totals.activeNow, 1);
    assert.equal(overview.totals.aiToday, 2);
  });

  it('stops a person at the daily AI limit', async () => {
    process.env.AI_DAILY_LIMIT = '2';
    try {
      const { id } = await createAccessCode({ label: 'A' });
      await countAiUse(id, 'chat');
      await countAiUse(id, 'chat');
      await assert.rejects(countAiUse(id, 'chat'), /2 AI requests/);
    } finally {
      delete process.env.AI_DAILY_LIMIT;
    }
  });
});
