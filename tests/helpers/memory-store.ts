import { StoreConflict, setBackendForTests, setWorkspaceForTests, type StoreBackend } from '@/lib/server/store';
import { clearAccessCaches } from '@/lib/server/access';

/**
 * In-memory stand-in for the Blob store, with the same ETag rules: a write
 * with a stale ETag (or a create when the document exists) is a conflict.
 * `delayMs` adds random latency so parallel writes really race.
 */
export function useMemoryStore(options: { delayMs?: number } = {}) {
  const docs = new Map<string, { text: string; version: number }>();
  const files = new Map<string, { contentType: string; size: number }>();
  const removed: string[] = [];
  const stats = { writes: 0, conflicts: 0 };
  let failRemove = false;

  const wait = () =>
    options.delayMs ? new Promise((r) => setTimeout(r, Math.random() * options.delayMs!)) : Promise.resolve();

  const backend: StoreBackend = {
    async read(path) {
      await wait();
      const doc = docs.get(path);
      return doc ? { text: doc.text, etag: `"v${doc.version}"` } : null;
    },
    async write(path, text, etag) {
      await wait();
      const doc = docs.get(path);
      const current = doc ? `"v${doc.version}"` : null;
      if (current !== etag) {
        stats.conflicts += 1;
        throw new StoreConflict();
      }
      docs.set(path, { text, version: (doc?.version ?? 0) + 1 });
      stats.writes += 1;
    },
    async stat(pathname) {
      const file = files.get(pathname);
      if (!file) throw new Error('not found');
      return file;
    },
    async remove(pathname) {
      if (failRemove) throw new Error('storage down');
      removed.push(pathname);
      files.delete(pathname);
      docs.delete(pathname);
    },
  };

  setBackendForTests(backend);
  // Tests have no cookie: they act as the administrator unless a test switches workspace.
  setWorkspaceForTests('admin');
  clearAccessCaches();
  return {
    stats,
    removed,
    /** Every stored document, to check what is (not) written to storage. */
    dump: () => [...docs.entries()].map(([path, doc]) => ({ path, text: doc.text })),
    /** Pretend the browser uploaded a file to the store. */
    addUpload(pathname: string, contentType = 'image/jpeg', size = 1234) {
      files.set(pathname, { contentType, size });
    },
    failRemoves() {
      failRemove = true;
    },
    reset() {
      setBackendForTests(null);
      setWorkspaceForTests(null);
    },
  };
}

export const uploadPath = (name = 'photo.jpg') => `uploads/${crypto.randomUUID()}/${name}`;
