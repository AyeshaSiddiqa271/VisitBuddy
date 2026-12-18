import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_TTL_SECONDS,
  createSessionToken,
  isAuthenticated,
  loginConfigProblem,
  readCookie,
  readSession,
  verifyAdminLogin,
  verifyAccessCode,
  verifySessionToken,
} from '@/lib/server/auth';

const CODE = 'family-test-code-1234';
const SECRET = 'x'.repeat(40);

describe('access code login', () => {
  beforeEach(() => {
    process.env.ACCESS_CODE = CODE;
    process.env.AUTH_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.ACCESS_CODE;
    delete process.env.AUTH_SECRET;
  });

  it('accepts the right code, ignoring case and spaces', () => {
    assert.equal(verifyAccessCode(CODE), true);
    assert.equal(verifyAccessCode(`  ${CODE.toUpperCase()} `), true);
  });

  it('rejects a wrong code or a non-string', () => {
    assert.equal(verifyAccessCode('family-test-code-1235'), false);
    assert.equal(verifyAccessCode(''), false);
    assert.equal(verifyAccessCode(undefined), false);
    assert.equal(verifyAccessCode({ code: CODE }), false);
  });

  it('fails closed when the settings are missing or weak', () => {
    process.env.ACCESS_CODE = 'short';
    assert.match(loginConfigProblem() ?? '', /too short/);
    assert.equal(verifyAccessCode('short'), false);
    assert.equal(createSessionToken(), null);

    process.env.ACCESS_CODE = CODE;
    delete process.env.AUTH_SECRET;
    assert.match(loginConfigProblem() ?? '', /AUTH_SECRET/);
    assert.equal(verifyAccessCode(CODE), false);
  });

  it('issues session tokens that verify until they expire', () => {
    const now = Date.now();
    const token = createSessionToken(undefined, now)!;
    assert.equal(verifySessionToken(token, now), true);
    assert.equal(verifySessionToken(token, now + (SESSION_TTL_SECONDS - 10) * 1000), true);
    assert.equal(verifySessionToken(token, now + (SESSION_TTL_SECONDS + 1) * 1000), false);
  });

  it('rejects tampered tokens and tokens from another code', () => {
    const token = createSessionToken()!;
    const [expires, nonce, role, wid, sig] = token.split('.');
    assert.equal(verifySessionToken(`${Number(expires) + 999}.${nonce}.${role}.${wid}.${sig}`), false);
    assert.equal(verifySessionToken(`${expires}.${nonce}.${role}.${wid}.${sig.slice(0, -2)}xx`), false);
    // A signed user token cannot be turned into an administrator or moved to another workspace.
    assert.equal(verifySessionToken(`${expires}.${nonce}.u.${wid}.${sig}`), false);
    assert.equal(verifySessionToken(`${expires}.${nonce}.${role}.other1.${sig}`), false);
    assert.equal(verifySessionToken('garbage'), false);
    assert.equal(verifySessionToken(null), false);

    process.env.ACCESS_CODE = 'a-completely-new-code';
    assert.equal(verifySessionToken(token), false, 'changing the code signs everyone out');
  });

  it('reads the session cookie from a request', () => {
    const token = createSessionToken()!;
    assert.equal(readCookie(`a=1; vb_session=${token}; b=2`, 'vb_session'), token);
    assert.equal(isAuthenticated(new Request('http://x/', { headers: { cookie: `vb_session=${token}` } })), true);
    assert.equal(isAuthenticated(new Request('http://x/')), false);
  });

  it('keeps the role and workspace inside the signed token', () => {
    const user = createSessionToken({ role: 'user', wid: 'abc123def456' })!;
    assert.deepEqual(readSession(user), { role: 'user', wid: 'abc123def456' });
    assert.deepEqual(readSession(createSessionToken()!), { role: 'admin', wid: 'admin' });
    assert.equal(createSessionToken({ role: 'user', wid: 'Bad Id!' }), null);
    assert.equal(createSessionToken({ role: 'user', wid: 'admin' }) && readSession(createSessionToken({ role: 'user', wid: 'admin' })), null);
  });

  it('administrator sign-in needs the username and the master code', () => {
    assert.equal(verifyAdminLogin('maurice', CODE), true);
    assert.equal(verifyAdminLogin('  Maurice ', CODE.toUpperCase()), true);
    assert.equal(verifyAdminLogin('maurice', 'wrong-code-wrong'), false);
    assert.equal(verifyAdminLogin('someone', CODE), false);
    assert.equal(verifyAdminLogin(undefined, CODE), false);
    process.env.ADMIN_USERNAME = 'Boss';
    assert.equal(verifyAdminLogin('boss', CODE), true);
    assert.equal(verifyAdminLogin('maurice', CODE), false);
    delete process.env.ADMIN_USERNAME;
  });
});
