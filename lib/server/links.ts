import crypto from 'node:crypto';
import { ServiceError } from './errors';

/**
 * Signed, unguessable links that open one thing without the family code:
 *   - 'visit': a read-only visit (sent on WhatsApp), with an expiry date;
 *   - 'card':  a person's emergency card (the QR code), no expiry.
 * A link names a version number; raising the version on the visit or person
 * ("Stop sharing", "Reset QR code") cancels every earlier link at once.
 * Nothing is stored for a link: the signature is the proof.
 */

export type LinkKind = 'visit' | 'card';

export interface LinkPayload {
  id: string;
  version: number;
  /** Seconds since 1970; 0 = never expires. */
  expiresAt: number;
  /** The workspace (access code) the thing belongs to. */
  ws: string;
}

function signingKey(): Buffer | null {
  const secret = process.env.AUTH_SECRET?.trim() ?? '';
  if (secret.length < 32) return null;
  return crypto.createHash('sha256').update(`visitbuddy-links|v1|${secret}`).digest();
}

const hmac = (key: Buffer, payload: string) =>
  crypto.createHmac('sha256', key).update(payload).digest('base64url');

export function signLink(kind: LinkKind, { id, version, expiresAt, ws }: LinkPayload): string {
  const key = signingKey();
  if (!key) throw new ServiceError('Sharing is not set up on the server (AUTH_SECRET).', 503);
  const payload = Buffer.from(`${kind}|${id}|${version}|${expiresAt}|${ws}`).toString('base64url');
  return `${payload}.${hmac(key, payload)}`;
}

/** The link's contents, or null if it is forged, of another kind, or expired. */
export function readLink(token: unknown, kind: LinkKind, nowMs: number = Date.now()): LinkPayload | null {
  const key = signingKey();
  if (!key || typeof token !== 'string' || token.length > 400) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  const expected = Buffer.from(hmac(key, payload));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

  const parts = Buffer.from(payload, 'base64url').toString('utf8').split('|');
  if ((parts.length !== 4 && parts.length !== 5) || parts[0] !== kind) return null;
  const ws = parts[4] ?? 'admin';
  if (!/^[a-z0-9]{3,32}$/.test(ws)) return null;
  const version = Number(parts[2]);
  const expiresAt = Number(parts[3]);
  if (!Number.isInteger(version) || version < 0 || !Number.isInteger(expiresAt) || expiresAt < 0) return null;
  if (expiresAt !== 0 && expiresAt * 1000 <= nowMs) return null;
  return { id: parts[1], version, expiresAt, ws };
}
