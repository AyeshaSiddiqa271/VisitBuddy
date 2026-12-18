import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createMember, createVisit, patchVisit } from '@/lib/server/family';
import { ServiceError } from '@/lib/server/errors';
import { StoreConflict, readData, setBackendForTests, updateData } from '@/lib/server/store';
import { useMemoryStore } from './helpers/memory-store';

afterEach(() => setBackendForTests(null));

describe('saving at the same moment', () => {
  it('starts empty', async () => {
    useMemoryStore();
    assert.deepEqual(await readData(), { version: 1, members: [], visits: [], files: [], smartNotes: [] });
  });

  it('keeps every change when two phones save at once', async () => {
    const store = useMemoryStore({ delayMs: 15 });
    const m = await createMember({ name: 'Ali' });
    const v = await createVisit({
      memberId: m.id,
      dateTime: '2026-12-06T10:00',
      checklist: Array.from({ length: 6 }, (_, i) => ({ kind: 'ask', text: `Question ${i}` })),
    });

    // Dad ticks six items quickly while Mum adds two more and types notes.
    await Promise.all([
      ...v.checklist.map((item) => patchVisit(v.id, { op: 'toggle', itemId: item.id, done: true })),
      patchVisit(v.id, { op: 'addItem', kind: 'bring', text: 'Insurance card' }),
      patchVisit(v.id, { op: 'addItem', kind: 'tell', text: 'Fever since Monday' }),
      patchVisit(v.id, { op: 'notes', notes: { diagnosis: 'Viral fever' } }),
    ]);

    const visit = (await readData()).visits[0];
    assert.equal(visit.checklist.length, 8);
    assert.equal(visit.checklist.filter((i) => i.done).length, 6);
    assert.equal(visit.notes.diagnosis, 'Viral fever');
    assert.ok(store.stats.conflicts > 0, 'the test should really have raced');
  });

  it('does not retry when the change itself fails', async () => {
    useMemoryStore();
    let attempts = 0;
    await assert.rejects(
      updateData(() => {
        attempts += 1;
        throw new Error('bad change');
      }),
      /bad change/
    );
    assert.equal(attempts, 1);
  });

  it('gives up with a 409 instead of retrying forever', async () => {
    let writes = 0;
    setBackendForTests({
      read: async () => ({ text: '{}', etag: '"v1"' }),
      write: async () => {
        writes += 1;
        throw new StoreConflict();
      },
      stat: async () => ({ contentType: '', size: 0 }),
      remove: async () => undefined,
    });
    await assert.rejects(updateData(() => null), (err: unknown) => {
      assert.ok(err instanceof ServiceError);
      assert.equal(err.status, 409);
      return true;
    });
    assert.equal(writes, 12);
  });
});
