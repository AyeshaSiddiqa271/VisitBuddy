import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { createSessionToken, SESSION_COOKIE } from '@/lib/server/auth';

const B = 'http://localhost:3300';
const visit = (path: string, signedIn = false) =>
  proxy(
    new NextRequest(B + path, {
      headers: signedIn ? { cookie: `${SESSION_COOKIE}=${createSessionToken()}` } : {},
    })
  );
const location = (res: Response) => res.headers.get('location')?.replace(B, '') ?? null;

before(() => {
  process.env.ACCESS_CODE = 'family-proxy-test-code';
  process.env.AUTH_SECRET = 'p'.repeat(40);
});
after(() => {
  delete process.env.ACCESS_CODE;
  delete process.env.AUTH_SECRET;
});

describe('access gate', () => {
  it('sends new visitors from the home page to the landing page', () => {
    assert.equal(location(visit('/')), '/welcome');
  });

  it('sends other pages to the login page', () => {
    assert.equal(location(visit('/visits/new')), '/login');
    assert.equal(location(visit('/members/abc')), '/login');
  });

  it('keeps the landing page, share links and emergency cards open', () => {
    for (const path of ['/welcome', '/s/token', '/e/token', '/login']) {
      assert.equal(location(visit(path)), null, path);
    }
  });

  it('answers API calls without the code with 401', async () => {
    const res = visit('/api/members');
    assert.equal(res.status, 401);
  });

  it('lets the family in, and skips the login page once signed in', () => {
    assert.equal(location(visit('/', true)), null);
    assert.equal(location(visit('/welcome', true)), null);
    assert.equal(location(visit('/login', true)), '/');
  });
});
