import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readLink, signLink } from '@/lib/server/links';

describe('signed share links', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'k'.repeat(40);
  });
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  const now = Date.now();
  const inAWeek = Math.floor(now / 1000) + 7 * 86400;

  it('round-trips id, version and expiry', () => {
    const token = signLink('visit', { id: 'v1', version: 3, expiresAt: inAWeek, ws: 'admin' });
    assert.deepEqual(readLink(token, 'visit', now), { id: 'v1', version: 3, expiresAt: inAWeek, ws: 'admin' });
  });

  it('expires, but a card link (expiresAt 0) never does', () => {
    const token = signLink('visit', { id: 'v1', version: 0, expiresAt: inAWeek, ws: 'admin' });
    assert.equal(readLink(token, 'visit', (inAWeek + 1) * 1000), null);
    const card = signLink('card', { id: 'm1', version: 0, expiresAt: 0, ws: 'admin' });
    assert.ok(readLink(card, 'card', now + 10 * 365 * 86400 * 1000));
  });

  it('cannot be used as the other kind of link', () => {
    const card = signLink('card', { id: 'm1', version: 0, expiresAt: 0, ws: 'admin' });
    assert.equal(readLink(card, 'visit', now), null);
  });

  it('rejects forged or damaged links', () => {
    const token = signLink('visit', { id: 'v1', version: 0, expiresAt: inAWeek, ws: 'admin' });
    const [payload, sig] = token.split('.');
    const forged = Buffer.from(`visit|v2|0|${inAWeek}`).toString('base64url');
    assert.equal(readLink(`${forged}.${sig}`, 'visit', now), null);
    assert.equal(readLink(`${payload}.${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`, 'visit', now), null);
    assert.equal(readLink(`${payload}`, 'visit', now), null);
    assert.equal(readLink(`${token}.extra`, 'visit', now), null);
    assert.equal(readLink(42, 'visit', now), null);
    assert.equal(readLink('x'.repeat(500), 'visit', now), null);
  });

  it('stops working when AUTH_SECRET changes, and refuses to sign without one', () => {
    const token = signLink('visit', { id: 'v1', version: 0, expiresAt: inAWeek, ws: 'admin' });
    process.env.AUTH_SECRET = 'z'.repeat(40);
    assert.equal(readLink(token, 'visit', now), null);
    delete process.env.AUTH_SECRET;
    assert.throws(() => signLink('visit', { id: 'v1', version: 0, expiresAt: inAWeek, ws: 'admin' }), /AUTH_SECRET/);
    assert.equal(readLink(token, 'visit', now), null);
  });
});
