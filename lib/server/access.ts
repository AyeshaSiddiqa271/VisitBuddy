import crypto from 'node:crypto';
import { ServiceError } from './errors';
import {
  ACCESS_PATH,
  ADMIN_WORKSPACE,
  readDoc,
  readWorkspaceData,
  removeDoc,
  removeFile,
  updateDoc,
  workspaceDataPath,
} from './store';

/**
 * Access codes for more than one family, made by the administrator.
 *
 * - One document (access.json) holds the codes and, next to them, usage
 *   numbers per workspace: when someone was last active, a generic label of
 *   what they did last, and counters. It never holds anyone's records or any
 *   text a person typed.
 * - A code is stored twice: a keyed hash to find it at sign-in, and an
 *   encrypted copy so the administrator can copy it again later. Both keys
 *   come from AUTH_SECRET, so the stored document alone reveals no code.
 * - Each code owns one workspace (store.ts), named by the code's id.
 */

export interface AccessCode {
  /** Also the workspace id. */
  id: string;
  label: string;
  /** Keyed hash of the normalized code (how sign-in finds it). */
  lookup: string;
  /** The code itself, encrypted, so the administrator can copy it again. */
  sealed: string;
  createdAt: string;
  /** ISO time, or null for a code that never expires. */
  expiresAt: string | null;
  revoked: boolean;
}

export interface Usage {
  lastActiveAt: string | null;
  /** A generic label such as "Organized notes". Never anything typed by the person. */
  lastAction: string;
  logins: number;
  organize: number;
  chat: number;
  speech: number;
  /** AI requests today (UTC day), for the daily limit. */
  dayKey: string;
  dayCount: number;
}

interface AccessDoc {
  version: 1;
  codes: AccessCode[];
  usage: Record<string, Usage>;
}

const emptyUsage = (): Usage => ({
  lastActiveAt: null,
  lastAction: '',
  logins: 0,
  organize: 0,
  chat: 0,
  speech: 0,
  dayKey: '',
  dayCount: 0,
});

function parseDoc(raw: unknown): AccessDoc {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<AccessDoc>;
  return {
    version: 1,
    codes: Array.isArray(value.codes) ? value.codes : [],
    usage: value.usage && typeof value.usage === 'object' && !Array.isArray(value.usage) ? value.usage : {},
  };
}

const nowIso = () => new Date().toISOString();

// ----------------------------------------------------------------- crypto

function secret(): string {
  const value = process.env.AUTH_SECRET?.trim() ?? '';
  if (value.length < 32) throw new ServiceError('AUTH_SECRET is not set up on the server.', 503);
  return value;
}

const lookupKey = () => crypto.createHash('sha256').update(`visitbuddy-codes-lookup|v1|${secret()}`).digest();
const sealKey = () => crypto.createHash('sha256').update(`visitbuddy-codes-seal|v1|${secret()}`).digest();

/** Upper case, letters and digits only: "vb-ab12 cd34" and "VBAB12CD34" are the same code. */
export const normalizeCode = (value: string): string => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

const lookupOf = (code: string): string =>
  crypto.createHmac('sha256', lookupKey()).update(normalizeCode(code)).digest('base64url');

function seal(code: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', sealKey(), iv);
  const body = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

function unseal(sealed: string): string {
  try {
    const raw = Buffer.from(sealed, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', sealKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

// No 0/O, 1/I/L: codes get read out loud and typed on phones.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** e.g. VB-7K2M-Q9XD-4HTA (12 random characters, about 59 bits). */
export function generateCode(): string {
  const chars = Array.from({ length: 12 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]);
  return `VB-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8).join('')}`;
}

// ------------------------------------------------------------------ state

const isExpired = (code: AccessCode, nowMs: number): boolean =>
  code.expiresAt !== null && Date.parse(code.expiresAt) <= nowMs;

export type CodeStatus = 'active' | 'revoked' | 'expired';
export const statusOf = (code: AccessCode, nowMs: number = Date.now()): CodeStatus =>
  code.revoked ? 'revoked' : isExpired(code, nowMs) ? 'expired' : 'active';

/** Remembered for a few seconds so a busy page does not read the document for every request. */
const ACTIVE_TTL_MS = 5_000;
const activeCache = new Map<string, { ok: boolean; at: number }>();
const lastTouch = new Map<string, number>();

export function clearAccessCaches(): void {
  activeCache.clear();
  lastTouch.clear();
}

/** False once the administrator revokes or deletes the code, or it expires. */
export async function isWorkspaceActive(workspace: string): Promise<boolean> {
  if (workspace === ADMIN_WORKSPACE) return true;
  const cached = activeCache.get(workspace);
  const now = Date.now();
  if (cached && now - cached.at < ACTIVE_TTL_MS) return cached.ok;
  const doc = await readDoc(ACCESS_PATH, parseDoc);
  const code = doc.codes.find((c) => c.id === workspace);
  const ok = Boolean(code) && statusOf(code!, now) === 'active';
  // Only "active" is remembered: switching a code back on works at once.
  if (ok) activeCache.set(workspace, { ok, at: now });
  return ok;
}

// ----------------------------------------------------------- sign in / out

/** The workspace a typed access code opens, or null. Counts the sign-in. */
export async function authenticateCode(typed: unknown): Promise<{ wid: string } | null> {
  if (typeof typed !== 'string' || normalizeCode(typed).length < 8) return null;
  const lookup = lookupOf(typed);
  const doc = await readDoc(ACCESS_PATH, parseDoc);
  const code = doc.codes.find((c) => {
    const a = Buffer.from(c.lookup);
    const b = Buffer.from(lookup);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!code || statusOf(code) !== 'active') return null;
  await updateDoc(ACCESS_PATH, parseDoc, (d) => {
    const usage = (d.usage[code.id] ??= emptyUsage());
    usage.logins += 1;
    usage.lastActiveAt = nowIso();
    usage.lastAction = 'Signed in';
  });
  return { wid: code.id };
}

/** Generic words for the admin's "what are they doing" column. */
export function actionLabel(method: string, pathname: string): string {
  if (pathname.startsWith('/api/smart')) return 'Organized notes';
  if (pathname.startsWith('/api/ai/chat')) return 'Asked a question';
  if (pathname.startsWith('/api/ai/speech')) return 'Listened to a summary';
  if (pathname.startsWith('/api/visits')) return method === 'POST' ? 'Planned a visit' : 'Updated a visit';
  if (pathname.startsWith('/api/members')) return 'Updated the family';
  if (pathname.startsWith('/api/files') || pathname.startsWith('/api/upload')) return 'Saved a paper';
  return 'Used the app';
}

/** Notes that this workspace was just used. At most one write a minute per person. */
export async function touchActivity(workspace: string, action: string): Promise<void> {
  if (workspace === ADMIN_WORKSPACE) return;
  const now = Date.now();
  if (now - (lastTouch.get(workspace) ?? 0) < 60_000) return;
  lastTouch.set(workspace, now);
  try {
    await updateDoc(ACCESS_PATH, parseDoc, (d) => {
      if (!d.codes.some((c) => c.id === workspace)) return;
      const usage = (d.usage[workspace] ??= emptyUsage());
      usage.lastActiveAt = nowIso();
      usage.lastAction = action;
    });
  } catch {
    // usage numbers are best effort; never fail the person's request for them
  }
}

// ---------------------------------------------------------------- AI limit

export type AiKind = 'organize' | 'chat' | 'speech';

export const dailyAiLimit = (): number => {
  const value = Number(process.env.AI_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 60;
};

/** Counts one AI request, or refuses it when the person has used up today's allowance. */
export async function countAiUse(workspace: string, kind: AiKind): Promise<void> {
  const today = nowIso().slice(0, 10);
  const limit = dailyAiLimit();
  await updateDoc(ACCESS_PATH, parseDoc, (d) => {
    const usage = (d.usage[workspace] ??= emptyUsage());
    if (usage.dayKey !== today) {
      usage.dayKey = today;
      usage.dayCount = 0;
    }
    if (usage.dayCount >= limit) {
      throw new ServiceError(`You have used today's ${limit} AI requests. They reset tomorrow.`, 429);
    }
    usage.dayCount += 1;
    usage[kind] += 1;
    usage.lastActiveAt = nowIso();
    usage.lastAction = kind === 'organize' ? 'Organized notes' : kind === 'chat' ? 'Asked a question' : 'Listened to a summary';
  });
}

// ------------------------------------------------------------ administrator

const MAX_CODES = 200;
const EXPIRY_CHOICES = [0, 7, 30, 90, 365] as const;

export interface CodeSummary {
  id: string;
  label: string;
  code: string;
  status: CodeStatus;
  createdAt: string;
  expiresAt: string | null;
  usage: Usage;
  /** How much is stored, never what it says. */
  counts: { people: number; visits: number; papers: number; smartNotes: number };
}

export async function createAccessCode(input: Record<string, unknown>): Promise<{ id: string; code: string }> {
  const label = typeof input.label === 'string' ? input.label.trim() : '';
  if (!label) throw new ServiceError('Give the code a name, for example the person or family it is for.', 400);
  if (label.length > 60) throw new ServiceError('The name is too long (at most 60 characters).', 400);
  const days = Number(input.days ?? 0);
  if (!(EXPIRY_CHOICES as readonly number[]).includes(days)) {
    throw new ServiceError('Choose how long the code works: never expires, 7, 30, 90 or 365 days.', 400);
  }
  const plain = generateCode();
  const entry: AccessCode = {
    id: crypto.randomBytes(8).toString('hex'),
    label,
    lookup: lookupOf(plain),
    sealed: seal(plain),
    createdAt: nowIso(),
    expiresAt: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
    revoked: false,
  };
  await updateDoc(ACCESS_PATH, parseDoc, (d) => {
    if (d.codes.length >= MAX_CODES) throw new ServiceError(`You can have at most ${MAX_CODES} codes.`, 400);
    d.codes.push(entry);
    d.usage[entry.id] = emptyUsage();
  });
  return { id: entry.id, code: plain };
}

async function countsOf(workspace: string): Promise<CodeSummary['counts']> {
  try {
    const data = await readWorkspaceData(workspace);
    return { people: data.members.length, visits: data.visits.length, papers: data.files.length, smartNotes: data.smartNotes.length };
  } catch {
    return { people: 0, visits: 0, papers: 0, smartNotes: 0 };
  }
}

export async function listAccessCodes(): Promise<CodeSummary[]> {
  const doc = await readDoc(ACCESS_PATH, parseDoc);
  const now = Date.now();
  const summaries = await Promise.all(
    doc.codes.map(async (c): Promise<CodeSummary> => ({
      id: c.id,
      label: c.label,
      code: unseal(c.sealed),
      status: statusOf(c, now),
      createdAt: c.createdAt,
      expiresAt: c.expiresAt,
      usage: { ...emptyUsage(), ...doc.usage[c.id] },
      counts: await countsOf(c.id),
    }))
  );
  return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function findCode(doc: AccessDoc, id: unknown): AccessCode {
  const code = doc.codes.find((c) => c.id === id);
  if (!code) throw new ServiceError('That access code was not found.', 404);
  return code;
}

export async function updateAccessCode(id: string, body: Record<string, unknown>): Promise<{ ok: true }> {
  await updateDoc(ACCESS_PATH, parseDoc, (d) => {
    const code = findCode(d, id);
    if (typeof body.revoked === 'boolean') code.revoked = body.revoked;
    if (typeof body.label === 'string') {
      const label = body.label.trim();
      if (!label || label.length > 60) throw new ServiceError('Give the code a name of up to 60 characters.', 400);
      code.label = label;
    }
  });
  activeCache.delete(id);
  return { ok: true };
}

/** Deletes the code and everything its person saved (records, photos, files). */
export async function deleteAccessCode(id: string): Promise<{ ok: true }> {
  await updateDoc(ACCESS_PATH, parseDoc, (d) => {
    findCode(d, id);
    d.codes = d.codes.filter((c) => c.id !== id);
    delete d.usage[id];
  });
  activeCache.delete(id);
  lastTouch.delete(id);

  const data = await readWorkspaceData(id);
  const paths = [...data.files.map((f) => f.pathname), ...data.members.flatMap((m) => (m.photo ? [m.photo.pathname] : []))];
  await Promise.all(paths.map((p) => removeFile(p).catch(() => undefined)));
  await removeDoc(workspaceDataPath(id)).catch(() => undefined);
  return { ok: true };
}

export interface AdminOverview {
  codes: CodeSummary[];
  totals: { codes: number; active: number; activeNow: number; active24h: number; active7d: number; aiToday: number };
}

export async function adminOverview(): Promise<AdminOverview> {
  const codes = await listAccessCodes();
  const now = Date.now();
  const since = (ms: number) => (c: CodeSummary) =>
    c.usage.lastActiveAt !== null && now - Date.parse(c.usage.lastActiveAt) <= ms;
  const today = nowIso().slice(0, 10);
  return {
    codes,
    totals: {
      codes: codes.length,
      active: codes.filter((c) => c.status === 'active').length,
      activeNow: codes.filter(since(5 * 60_000)).length,
      active24h: codes.filter(since(86_400_000)).length,
      active7d: codes.filter(since(7 * 86_400_000)).length,
      aiToday: codes.reduce((sum, c) => sum + (c.usage.dayKey === today ? c.usage.dayCount : 0), 0),
    },
  };
}
