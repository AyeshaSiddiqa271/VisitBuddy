import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { POST as addMember } from '@/app/api/members/route';
import { DELETE as removeMember, PATCH as editMember } from '@/app/api/members/[id]/route';
import { POST as addVisit } from '@/app/api/visits/route';
import { PATCH as editVisit } from '@/app/api/visits/[id]/route';
import { POST as saveFile } from '@/app/api/files/route';
import { GET as openFile } from '@/app/api/files/[id]/route';
import { POST as uploadToken } from '@/app/api/upload/route';
import { DELETE as stopShare, POST as share } from '@/app/api/visits/[id]/share/route';
import { DELETE as resetCardRoute } from '@/app/api/members/[id]/card/route';
import { DELETE as dropPhoto, GET as openPhoto, POST as setPhoto } from '@/app/api/members/[id]/photo/route';
import { GET as sharedFile } from '@/app/s/[token]/files/[fileId]/route';
import { useMemoryStore } from './helpers/memory-store';

const CODE = 'family-api-test-code';
const B = 'http://localhost:3300';
let store: ReturnType<typeof useMemoryStore>;
let cookie = '';

const json = (path: string, method: string, body?: unknown, withCookie = true) =>
  new Request(B + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(withCookie && cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

before(() => {
  process.env.ACCESS_CODE = CODE;
  process.env.AUTH_SECRET = 's'.repeat(40);
  store = useMemoryStore();
});
after(() => {
  store.reset();
  delete process.env.ACCESS_CODE;
  delete process.env.AUTH_SECRET;
});

describe('API', () => {
  it('refuses everything without signing in', async () => {
    assert.equal((await addMember(json('/api/members', 'POST', { name: 'A' }, false))).status, 401);
    assert.equal((await editVisit(json('/api/visits/x', 'PATCH', {}, false), params('x'))).status, 401);
    assert.equal((await openFile(new Request(B + '/api/files/x'), params('x'))).status, 401);
    assert.equal((await uploadToken(json('/api/upload', 'POST', {}, false))).status, 401);
  });

  it('rejects a wrong code and accepts the right one', async () => {
    const wrong = await login(json('/api/auth/login', 'POST', { code: 'nope' }, false));
    assert.equal(wrong.status, 401);
    const right = await login(json('/api/auth/login', 'POST', { username: 'maurice', code: CODE.toUpperCase() }, false));
    assert.equal(right.status, 200);
    const set = right.headers.get('set-cookie') ?? '';
    assert.match(set, /vb_session=/);
    assert.match(set, /HttpOnly/i);
    assert.match(set, /SameSite=lax/i);
    cookie = set.split(';')[0];
  });

  it('runs a whole visit through the API', async () => {
    const member = await (await addMember(json('/api/members', 'POST', { name: 'Ali', relation: 'Son' }))).json();
    assert.equal(member.name, 'Ali');

    const bad = await addVisit(json('/api/visits', 'POST', { memberId: member.id, dateTime: 'soon' }));
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).error, /date and time/);

    const visit = await (
      await addVisit(
        json('/api/visits', 'POST', {
          memberId: member.id,
          dateTime: '2026-12-06T10:00',
          checklist: [{ kind: 'ask', text: 'School?' }],
        })
      )
    ).json();
    const ticked = await (
      await editVisit(
        json(`/api/visits/${visit.id}`, 'PATCH', { op: 'toggle', itemId: visit.checklist[0].id, done: true }),
        params(visit.id)
      )
    ).json();
    assert.equal(ticked.checklist[0].done, true);

    const pathname = `uploads/${crypto.randomUUID()}/rx.jpg`;
    store.addUpload(pathname, 'image/jpeg', 2048);
    const saved = await saveFile(
      json('/api/files', 'POST', { pathname, visitId: visit.id, kind: 'prescription', title: 'Rx' })
    );
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).memberId, member.id);

    const busy = await removeMember(json(`/api/members/${member.id}`, 'DELETE'), params(member.id));
    assert.equal(busy.status, 409);
    const renamed = await editMember(json(`/api/members/${member.id}`, 'PATCH', { name: 'Ali K' }), params(member.id));
    assert.equal((await renamed.json()).name, 'Ali K');
  });

  it('shares a visit only when signed in, and refuses bad public links', async () => {
    const member = await (await addMember(json('/api/members', 'POST', { name: 'Sara' }))).json();
    const visit = await (
      await addVisit(json('/api/visits', 'POST', { memberId: member.id, dateTime: '2026-12-07T09:00' }))
    ).json();
    assert.equal((await share(json(`/api/visits/${visit.id}/share`, 'POST', { days: 7 }, false), params(visit.id))).status, 401);
    const made = await share(json(`/api/visits/${visit.id}/share`, 'POST', { days: 7 }), params(visit.id));
    assert.equal(made.status, 200);
    const body = await made.json();
    assert.ok(body.token && body.expiresAt && body.visit.id === visit.id);
    assert.equal((await share(json(`/api/visits/${visit.id}/share`, 'POST', { days: 2 }), params(visit.id))).status, 400);
    assert.equal((await stopShare(json(`/api/visits/${visit.id}/share`, 'DELETE'), params(visit.id))).status, 200);
    assert.equal((await resetCardRoute(json(`/api/members/${member.id}/card`, 'DELETE', undefined, false), params(member.id))).status, 401);
    assert.equal((await resetCardRoute(json(`/api/members/${member.id}/card`, 'DELETE'), params(member.id))).status, 200);

    const bad = await sharedFile(new Request(B + '/s/forged/files/x'), { params: Promise.resolve({ token: 'forged', fileId: 'x' }) });
    assert.equal(bad.status, 404);
    const stopped = await sharedFile(new Request(B + '/s/t/files/x'), { params: Promise.resolve({ token: body.token, fileId: 'x' }) });
    assert.equal(stopped.status, 404, 'a stopped link cannot open files');
  });

  it('sets and removes a profile photo only when signed in', async () => {
    const member = await (await addMember(json('/api/members', 'POST', { name: 'Omar' }))).json();
    assert.ok(member.color, 'a new person gets a colour');
    const pathname = `uploads/${crypto.randomUUID()}/photo.jpg`;
    store.addUpload(pathname, 'image/jpeg', 30_000);

    assert.equal((await setPhoto(json(`/api/members/${member.id}/photo`, 'POST', { pathname }, false), params(member.id))).status, 401);
    assert.equal((await openPhoto(new Request(B + `/api/members/${member.id}/photo`), params(member.id))).status, 401);
    const none = await openPhoto(new Request(B + `/api/members/${member.id}/photo`, { headers: { cookie } }), params(member.id));
    assert.equal(none.status, 404);

    const set = await setPhoto(json(`/api/members/${member.id}/photo`, 'POST', { pathname }), params(member.id));
    assert.equal(set.status, 200);
    assert.equal((await set.json()).photo.pathname, pathname);
    const dropped = await dropPhoto(json(`/api/members/${member.id}/photo`, 'DELETE'), params(member.id));
    assert.equal(dropped.status, 200);
    assert.equal((await dropped.json()).photo, undefined);
  });

  it('answers bad JSON with 400, not a crash', async () => {
    const res = await addMember(
      new Request(B + '/api/members', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: '{oops' })
    );
    assert.equal(res.status, 400);
  });

  it('signs out by clearing the cookie', async () => {
    const res = await logout(json('/api/auth/logout', 'POST'));
    assert.match(res.headers.get('set-cookie') ?? '', /vb_session=;.*Max-Age=0/i);
  });
});
