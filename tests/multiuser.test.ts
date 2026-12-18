import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST as login } from '@/app/api/auth/login/route';
import { GET as endSession } from '@/app/api/auth/logout/route';
import { POST as addMember } from '@/app/api/members/route';
import { GET as openPhoto } from '@/app/api/members/[id]/photo/route';
import { POST as makeCode } from '@/app/api/admin/codes/route';
import { DELETE as dropCode, PATCH as editCode } from '@/app/api/admin/codes/[id]/route';
import { POST as organize } from '@/app/api/smart/route';
import { POST as ask } from '@/app/api/ai/chat/route';
import { POST as listen } from '@/app/api/ai/speech/route';
import { proxy } from '@/proxy';
import { SESSION_COOKIE } from '@/lib/server/auth';
import { readData, runInWorkspace } from '@/lib/server/store';
import { clearAccessCaches } from '@/lib/server/access';
import { useMemoryStore } from './helpers/memory-store';

const B = 'http://localhost:3300';
const MASTER = 'master-code-for-tests';
let store: ReturnType<typeof useMemoryStore>;

before(() => {
  process.env.ACCESS_CODE = MASTER;
  process.env.AUTH_SECRET = 's'.repeat(40);
});
after(() => {
  delete process.env.ACCESS_CODE;
  delete process.env.AUTH_SECRET;
});
beforeEach(() => {
  store = useMemoryStore();
});
afterEach(() => store.reset());

const call = (path: string, method: string, cookie: string, body?: unknown) =>
  new Request(B + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

async function signIn(body: Record<string, unknown>): Promise<{ status: number; cookie: string }> {
  const res = await login(call('/api/auth/login', 'POST', '', body));
  return { status: res.status, cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] };
}

async function admin() {
  const { cookie } = await signIn({ username: 'maurice', code: MASTER });
  assert.ok(cookie.startsWith('vb_session='));
  return cookie;
}

async function newUser(adminCookie: string, label = 'Sara') {
  const made = (await (await makeCode(call('/api/admin/codes', 'POST', adminCookie, { label }))).json()) as { id: string; code: string };
  const { status, cookie } = await signIn({ code: made.code });
  assert.equal(status, 200);
  return { ...made, cookie };
}

describe('sign in', () => {
  it('the master code alone does not sign anyone in', async () => {
    assert.equal((await signIn({ code: MASTER })).status, 401);
    assert.equal((await signIn({ username: 'maurice', code: 'wrong-wrong-wrong' })).status, 401);
    assert.equal((await signIn({ username: 'eve', code: MASTER })).status, 401);
    assert.equal((await signIn({ username: 'maurice', code: MASTER })).status, 200);
  });

  it('a user code signs in as a user, and a revoked one is refused', async () => {
    const a = await admin();
    const user = await newUser(a);
    await editCode(call(`/api/admin/codes/${user.id}`, 'PATCH', a, { revoked: true }), params(user.id));
    assert.equal((await signIn({ code: user.code })).status, 401);
  });
});

describe('who may do what', () => {
  it('only the administrator can manage codes', async () => {
    const a = await admin();
    const user = await newUser(a);
    assert.equal((await makeCode(call('/api/admin/codes', 'POST', user.cookie, { label: 'x' }))).status, 403);
    assert.equal((await makeCode(call('/api/admin/codes', 'POST', '', { label: 'x' }))).status, 401);
    assert.equal((await dropCode(call(`/api/admin/codes/${user.id}`, 'DELETE', user.cookie), params(user.id))).status, 403);
    assert.equal((await makeCode(call('/api/admin/codes', 'POST', a, { label: 'ok' }))).status, 200);
  });

  it('the proxy keeps users out of /admin', async () => {
    const a = await admin();
    const user = await newUser(a);
    const open = (path: string, cookie: string) =>
      proxy(new NextRequest(B + path, { headers: cookie ? { cookie } : {} }));
    assert.equal(open('/admin', user.cookie).headers.get('location'), B + '/');
    assert.equal(open('/admin', a).headers.get('location'), null);
    assert.equal(open('/api/admin/codes', user.cookie).status, 403);
    assert.equal(open('/api/admin/codes', a).status, 200);
    assert.equal(open('/smart', user.cookie).headers.get('location'), null);
  });

  it('each person only ever sees their own family', async () => {
    const a = await admin();
    const sara = await newUser(a, 'Sara');
    const omar = await newUser(a, 'Omar');
    const saraKid = (await (await addMember(call('/api/members', 'POST', sara.cookie, { name: 'Sara Kid' }))).json()) as { id: string };
    await addMember(call('/api/members', 'POST', omar.cookie, { name: 'Omar Kid' }));
    await addMember(call('/api/members', 'POST', a, { name: 'Maurice Kid' }));

    const names = async (wid: string) => (await runInWorkspace(wid, () => readData())).members.map((m) => m.name);
    assert.deepEqual(await names(sara.id), ['Sara Kid']);
    assert.deepEqual(await names(omar.id), ['Omar Kid']);
    assert.deepEqual(await names('admin'), ['Maurice Kid']);

    // Omar cannot open Sara's member (404, not her data) even knowing the id.
    assert.equal((await openPhoto(call(`/api/members/${saraKid.id}/photo`, 'GET', omar.cookie), params(saraKid.id))).status, 404);
  });

  it('a switched-off code stops working on the very next request', async () => {
    const a = await admin();
    const user = await newUser(a);
    assert.equal((await addMember(call('/api/members', 'POST', user.cookie, { name: 'Kid' }))).status, 200);
    await editCode(call(`/api/admin/codes/${user.id}`, 'PATCH', a, { revoked: true }), params(user.id));
    clearAccessCaches();
    assert.equal((await addMember(call('/api/members', 'POST', user.cookie, { name: 'Kid 2' }))).status, 401);
    assert.equal((await organize(call('/api/smart', 'POST', user.cookie, { text: 'long enough text here' }))).status, 401);
    assert.equal((await ask(call('/api/ai/chat', 'POST', user.cookie, { question: 'x' }))).status, 401);
    assert.equal((await listen(call('/api/ai/speech', 'POST', user.cookie, { text: 'x' }))).status, 401);
  });

  it('a deleted code loses its data', async () => {
    const a = await admin();
    const user = await newUser(a);
    await addMember(call('/api/members', 'POST', user.cookie, { name: 'Kid' }));
    await dropCode(call(`/api/admin/codes/${user.id}`, 'DELETE', a), params(user.id));
    assert.deepEqual((await runInWorkspace(user.id, () => readData())).members, []);
    clearAccessCaches();
    assert.equal((await addMember(call('/api/members', 'POST', user.cookie, { name: 'Again' }))).status, 401);
  });

  it('sends a switched-off person to the login page with the reason', async () => {
    const res = await endSession(new Request(B + '/api/auth/logout'));
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('location'), B + '/login?ended=1');
    assert.match(res.headers.get('set-cookie') ?? '', new RegExp(`${SESSION_COOKIE}=;`));
  });

  it('the AI routes say clearly that the key is missing', async () => {
    const a = await admin();
    delete process.env.OPENAI_API_KEY;
    const res = await organize(call('/api/smart', 'POST', a, { text: 'Ali has had fever for two days.' }));
    assert.equal(res.status, 503);
    assert.match(((await res.json()) as { error: string }).error, /not switched on/);
  });
});
