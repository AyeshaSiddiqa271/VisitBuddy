import crypto from 'node:crypto';

/**
 * Access-code gate (adapted from the medical-scribe demo).
 *
 * - The administrator signs in with a username and ACCESS_CODE (the master
 *   code); everybody else types an access code the administrator created
 *   (lib/server/access.ts). Either way we answer with a signed, httpOnly
 *   cookie naming the role and workspace (no server-side session storage).
 * - The signing key mixes a random AUTH_SECRET with ACCESS_CODE, so changing
 *   either one signs everyone out.
 * - Everything fails closed: with a missing or weak ACCESS_CODE or AUTH_SECRET
 *   nobody can sign in, and the login page says what to fix.
 */

export const SESSION_COOKIE = 'vb_session';
/** Family phones stay signed in for 30 days. */
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MIN_ACCESS_CODE_LENGTH = 12;
export const MIN_AUTH_SECRET_LENGTH = 32;

const rawAccessCode = (): string => process.env.ACCESS_CODE?.trim() ?? '';
const rawAuthSecret = (): string => process.env.AUTH_SECRET?.trim() ?? '';

/** What is wrong with the login settings (for whoever deploys), or null. */
export function loginConfigProblem(): string | null {
  const code = rawAccessCode();
  if (!code) return 'The access code is not configured on the server (ACCESS_CODE).';
  if (code.length < MIN_ACCESS_CODE_LENGTH) {
    return `ACCESS_CODE on the server is too short. Use at least ${MIN_ACCESS_CODE_LENGTH} characters.`;
  }
  const secret = rawAuthSecret();
  if (!secret) {
    return `AUTH_SECRET is not set on the server. Add a random value of at least ${MIN_AUTH_SECRET_LENGTH} characters.`;
  }
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    return `AUTH_SECRET on the server is too short. Use at least ${MIN_AUTH_SECRET_LENGTH} characters.`;
  }
  return null;
}

function accessCode(): string | null {
  return loginConfigProblem() === null ? rawAccessCode() : null;
}

function signingKey(): Buffer | null {
  const code = accessCode();
  if (!code) return null;
  return crypto
    .createHash('sha256')
    .update(`visitbuddy-session|v1|${rawAuthSecret()}|${code}`)
    .digest();
}

const sha256 = (value: string): Buffer => crypto.createHash('sha256').update(value).digest();

/** Constant-time comparison of the typed code against ACCESS_CODE (case and spaces ignored). */
export function verifyAccessCode(candidate: unknown): boolean {
  const expected = accessCode();
  if (!expected || typeof candidate !== 'string') return false;
  const normalize = (v: string) => v.trim().toLowerCase();
  return crypto.timingSafeEqual(sha256(normalize(candidate)), sha256(normalize(expected)));
}

function sign(key: Buffer, payload: string): string {
  return crypto.createHmac('sha256', key).update(payload).digest('base64url');
}

export type Role = 'admin' | 'user';
/** Who is signed in: the administrator, or a person with a family access code. */
export interface Session {
  role: Role;
  /** The workspace this person's data lives in (the access code's id; 'admin' for the administrator). */
  wid: string;
}

const WID = /^[a-z0-9]{3,32}$/;
const ADMIN_SESSION: Session = { role: 'admin', wid: 'admin' };

/** The administrator's username (the master ACCESS_CODE alone does not sign anyone in). */
export const adminUsername = (): string => (process.env.ADMIN_USERNAME?.trim() || 'maurice').toLowerCase();

/** Administrator sign-in: the username and the master code, both compared in constant time. */
export function verifyAdminLogin(username: unknown, code: unknown): boolean {
  if (typeof username !== 'string') return false;
  const userOk = crypto
    .timingSafeEqual(sha256(username.trim().toLowerCase()), sha256(adminUsername()));
  return verifyAccessCode(code) && userOk;
}

/** Token format: `<expiresAtSeconds>.<nonce>.<role>.<workspace>.<hmac>`. Returns null if unconfigured. */
export function createSessionToken(session: Session = ADMIN_SESSION, nowMs: number = Date.now()): string | null {
  const key = signingKey();
  if (!key || !WID.test(session.wid)) return null;
  const expiresAt = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('base64url');
  const payload = `${expiresAt}.${nonce}.${session.role === 'admin' ? 'a' : 'u'}.${session.wid}`;
  return `${payload}.${sign(key, payload)}`;
}

/** The session a token proves, or null when it is forged, expired or malformed. */
export function readSession(token: string | null | undefined, nowMs: number = Date.now()): Session | null {
  const key = signingKey();
  if (!key || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 5) return null;
  const [expiresRaw, nonce, role, wid, signature] = parts;
  if ((role !== 'a' && role !== 'u') || !WID.test(wid)) return null;

  const expiresAt = Number(expiresRaw);
  const nowSeconds = Math.floor(nowMs / 1000);
  if (!Number.isInteger(expiresAt) || expiresAt <= nowSeconds) return null;
  if (expiresAt > nowSeconds + SESSION_TTL_SECONDS + 60) return null;

  const expected = Buffer.from(sign(key, `${expiresRaw}.${nonce}.${role}.${wid}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  // An administrator always uses the 'admin' workspace; a user never can.
  if ((role === 'a') !== (wid === 'admin')) return null;
  return { role: role === 'a' ? 'admin' : 'user', wid };
}

export function verifySessionToken(token: string | null | undefined, nowMs: number = Date.now()): boolean {
  return readSession(token, nowMs) !== null;
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

/** The session in the request's cookie, or null. */
export function sessionFromRequest(request: Request): Session | null {
  return readSession(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
}

/** True when the request carries a valid session cookie. */
export function isAuthenticated(request: Request): boolean {
  return sessionFromRequest(request) !== null;
}

/** Cookie attributes. `secure` only over https so local http testing works. */
export function sessionCookieOptions(request: Request) {
  const url = new URL(request.url);
  const secure =
    url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}
