import {
  BlobError,
  BlobNotFoundError,
  BlobPreconditionFailedError,
  del,
  get,
  head,
  put,
} from '@vercel/blob';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { FamilyData } from '@/lib/types';
import { SESSION_COOKIE, readSession } from './auth';
import { ServiceError, sleep } from './errors';

/**
 * Each access code has one workspace: its family data (members, visits, file
 * details, smart notes) lives in one JSON document in the private Vercel Blob
 * store; the files themselves sit next to it under uploads/. Each environment
 * (local, preview, production) keeps its own documents.
 *
 * Writes are read-modify-write with the document's ETag, so two phones saving at
 * the same moment never overwrite each other: the second one re-reads and retries.
 */

const ENVIRONMENT = (process.env.VERCEL_ENV || 'local').toLowerCase().replace(/[^a-z0-9-]/g, '');
const MAX_ATTEMPTS = 12;

/** Thrown by a backend when a conditional write lost the race. */
export class StoreConflict extends Error {
  constructor() {
    super('The data changed while saving.');
    this.name = 'StoreConflict';
  }
}

/** The few storage operations the app needs (Vercel Blob in production, memory in tests). */
export interface StoreBackend {
  read(path: string): Promise<{ text: string; etag: string } | null>;
  /** etag null = create; throws StoreConflict if the document changed (or already exists). */
  write(path: string, text: string, etag: string | null): Promise<void>;
  /** Details of an uploaded file; throws if it does not exist. */
  stat(pathname: string): Promise<{ contentType: string; size: number }>;
  remove(pathname: string): Promise<void>;
}

const blobBackend: StoreBackend = {
  async read(path) {
    let result: Awaited<ReturnType<typeof get>>;
    try {
      result = await get(path, { access: 'private', useCache: false });
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      throw err;
    }
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    // Reads come back with a weak ETag (W/"...", the body is compressed in
    // transit); conditional writes need the strong form of the same value.
    return { text, etag: result.blob.etag.replace(/^W\//, '') };
  },
  async write(path, text, etag) {
    try {
      await put(path, text, {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        cacheControlMaxAge: 60,
        ...(etag ? { ifMatch: etag } : {}),
      });
    } catch (err) {
      if (
        err instanceof BlobPreconditionFailedError ||
        // First save ever, raced by another first save: the document now exists.
        (!etag && err instanceof BlobError && /exist/i.test(err.message))
      ) {
        throw new StoreConflict();
      }
      throw err;
    }
  },
  async stat(pathname) {
    const info = await head(pathname);
    return { contentType: info.contentType, size: info.size };
  },
  async remove(pathname) {
    await del(pathname, { abortSignal: AbortSignal.timeout(8_000) });
  },
};

let testBackend: StoreBackend | null = null;

/** Tests run against an in-memory backend. */
export function setBackendForTests(backend: StoreBackend | null): void {
  testBackend = backend;
}

function backend(): StoreBackend {
  if (testBackend) return testBackend;
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    throw new ServiceError(
      'Storage is not set up on the server (BLOB_READ_WRITE_TOKEN). Connect a private Blob store to the project.',
      503
    );
  }
  return blobBackend;
}

export function isStorageConfigured(): boolean {
  return Boolean(testBackend) || Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

// ------------------------------------------------------------ workspaces

/**
 * Every access code opens its own workspace: its own family.json and nothing
 * else. The workspace comes from the signed session (never from the request
 * body), so one person's code can never reach another person's records.
 */
export const ADMIN_WORKSPACE = 'admin';
const WORKSPACE_ID = /^[a-z0-9]{3,32}$/;
export const isWorkspaceId = (value: unknown): value is string =>
  typeof value === 'string' && WORKSPACE_ID.test(value);

export const workspaceDataPath = (workspace: string): string => {
  if (!isWorkspaceId(workspace)) throw new ServiceError('Not signed in.', 401);
  return `data/${ENVIRONMENT}/workspaces/${workspace}/family.json`;
};
/** The list of access codes and their usage (Maurice's admin panel). */
export const ACCESS_PATH = `data/${ENVIRONMENT}/access.json`;

const workspaceContext = new AsyncLocalStorage<string>();
let testWorkspace: string | null = null;

/** Tests have no browser cookie: they pick the workspace here. */
export function setWorkspaceForTests(workspace: string | null): void {
  testWorkspace = workspace;
}

/** Runs `work` with every data call inside it bound to one workspace. */
export function runInWorkspace<T>(workspace: string, work: () => Promise<T>): Promise<T> {
  if (!isWorkspaceId(workspace)) throw new ServiceError('Not signed in.', 401);
  return workspaceContext.run(workspace, work);
}

/** The workspace of the current request: an explicit context, else the session cookie. */
export async function currentWorkspace(): Promise<string> {
  const bound = workspaceContext.getStore();
  if (bound) return bound;
  try {
    const { cookies } = await import('next/headers');
    const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
    if (session) return session.wid;
  } catch {
    // not inside a page or route request
  }
  if (testWorkspace) return testWorkspace;
  throw new ServiceError('Not signed in.', 401);
}

// -------------------------------------------------------------- documents

const emptyData = (): FamilyData => ({ version: 1, members: [], visits: [], files: [], smartNotes: [] });

function normalize(raw: unknown): FamilyData {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<FamilyData>;
  return {
    version: 1,
    members: Array.isArray(value.members) ? value.members : [],
    visits: Array.isArray(value.visits) ? value.visits : [],
    files: Array.isArray(value.files) ? value.files : [],
    smartNotes: Array.isArray(value.smartNotes) ? value.smartNotes : [],
  };
}

async function readDocWithEtag<T>(path: string, parse: (raw: unknown) => T): Promise<{ data: T; etag: string | null }> {
  const stored = await backend().read(path);
  if (!stored) return { data: parse(null), etag: null };
  return { data: parse(JSON.parse(stored.text)), etag: stored.etag };
}

/** Read-modify-write of one JSON document, retried when another save got there first. */
export async function updateDoc<D, T>(path: string, parse: (raw: unknown) => D, mutate: (data: D) => T): Promise<T> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { data, etag } = await readDocWithEtag(path, parse);
    const result = mutate(data);
    try {
      await backend().write(path, JSON.stringify(data), etag);
      return result;
    } catch (err) {
      if (!(err instanceof StoreConflict)) throw err;
      if (attempt === MAX_ATTEMPTS) break;
      await sleep(40 * Math.min(attempt, 5) + Math.floor(Math.random() * 150));
    }
  }
  throw new ServiceError('Too many changes at the same moment. Please try again.', 409);
}

export async function readDoc<D>(path: string, parse: (raw: unknown) => D): Promise<D> {
  return (await readDocWithEtag(path, parse)).data;
}

export const parseFamilyData = normalize;

export async function readData(): Promise<FamilyData> {
  return readDoc(workspaceDataPath(await currentWorkspace()), normalize);
}

/** Another workspace's data, for the admin panel's counts and for removing a workspace. */
export function readWorkspaceData(workspace: string): Promise<FamilyData> {
  return readDoc(workspaceDataPath(workspace), normalize);
}

export function removeDoc(path: string): Promise<void> {
  return backend().remove(path);
}

/**
 * Applies `mutate` to the latest data and saves it. `mutate` may run more than
 * once (after a conflicting save), so it must only change the data it is given.
 */
export async function updateData<T>(mutate: (data: FamilyData) => T): Promise<T> {
  return updateDoc(workspaceDataPath(await currentWorkspace()), normalize, mutate);
}

/** Details of an uploaded file, from the store (never trusted from the browser). */
export function statFile(pathname: string): Promise<{ contentType: string; size: number }> {
  return backend().stat(pathname);
}

export function removeFile(pathname: string): Promise<void> {
  return backend().remove(pathname);
}
