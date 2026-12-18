import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addFile, createMember, createVisit, deleteFile, deleteMember, deleteVisit, patchVisit, updateMember, updateFile,
} from '@/lib/server/family';
import { ServiceError } from '@/lib/server/errors';
import { readData } from '@/lib/server/store';
import { uploadPath, useMemoryStore } from './helpers/memory-store';

let store: ReturnType<typeof useMemoryStore>;
beforeEach(() => {
  store = useMemoryStore();
});
afterEach(() => store.reset());

async function rejects(work: Promise<unknown>, status: number, message?: RegExp) {
  await assert.rejects(work, (err: unknown) => {
    assert.ok(err instanceof ServiceError, `expected ServiceError, got ${String(err)}`);
    assert.equal(err.status, status);
    if (message) assert.match(err.message, message);
    return true;
  });
}

const newVisit = (memberId: string, extra: Record<string, unknown> = {}) =>
  createVisit({ memberId, doctor: 'Dr. Sara', clinic: 'Kids Clinic', dateTime: '2026-12-06T10:00', ...extra });

describe('family members', () => {
  it('adds a member with trimmed fields and a default relation', async () => {
    const m = await createMember({ name: '  Ali  ', birthDate: '2019-05-10', allergies: ' Penicillin ' });
    assert.equal(m.name, 'Ali');
    assert.equal(m.relation, 'Other');
    assert.equal(m.allergies, 'Penicillin');
    assert.equal((await readData()).members.length, 1);
  });

  it('rejects bad input', async () => {
    await rejects(createMember({ name: '   ' }), 400, /Name is required/);
    await rejects(createMember({ name: 'A', relation: 'Boss' }), 400, /relation/);
    await rejects(createMember({ name: 'A', birthDate: '10/05/2019' }), 400, /date/);
    await rejects(createMember({ name: 'A'.repeat(81) }), 400, /too long/);
    await rejects(createMember({ name: 'A', allergies: 42 }), 400, /must be text/);
  });

  it('updates only the fields sent', async () => {
    const m = await createMember({ name: 'Ali', relation: 'Son', allergies: 'Penicillin' });
    const updated = await updateMember(m.id, { bloodGroup: 'O+' });
    assert.equal(updated.bloodGroup, 'O+');
    assert.equal(updated.allergies, 'Penicillin');
    assert.equal(updated.relation, 'Son');
    await rejects(updateMember('missing', { name: 'X' }), 404);
  });

  it('will not delete someone who still has visits', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id);
    await rejects(deleteMember(m.id), 409);
    await deleteVisit(v.id);
    await deleteMember(m.id);
    assert.equal((await readData()).members.length, 0);
  });
});

describe('visits', () => {
  it('creates a visit with its checklist', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id, {
      checklist: [
        { kind: 'ask', text: 'School tomorrow?' },
        { kind: 'bring', text: 'Insurance card' },
      ],
    });
    assert.equal(v.status, 'planned');
    assert.equal(v.checklist.length, 2);
    assert.ok(v.checklist.every((i) => !i.done && i.answer === '' && i.id));
  });

  it('rejects visits for unknown people, bad times and bad checklists', async () => {
    const m = await createMember({ name: 'Ali' });
    await rejects(newVisit('nobody'), 404);
    await rejects(newVisit(m.id, { dateTime: '2026-12-06' }), 400, /date and time/);
    await rejects(newVisit(m.id, { checklist: [{ kind: 'maybe', text: 'x' }] }), 400);
    await rejects(newVisit(m.id, { checklist: [{ kind: 'ask', text: ' ' }] }), 400);
    const tooMany = Array.from({ length: 101 }, () => ({ kind: 'ask', text: 'q' }));
    await rejects(newVisit(m.id, { checklist: tooMany }), 400, /at most 100/);
  });

  it('ticks, answers, adds and removes checklist items', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id, { checklist: [{ kind: 'ask', text: 'School?' }] });
    const item = v.checklist[0];

    let after = await patchVisit(v.id, { op: 'toggle', itemId: item.id, done: true });
    assert.equal(after.checklist[0].done, true);
    after = await patchVisit(v.id, { op: 'answer', itemId: item.id, answer: ' After two days ' });
    assert.equal(after.checklist[0].answer, 'After two days');
    after = await patchVisit(v.id, { op: 'addItem', kind: 'tell', text: 'Fever since Monday' });
    assert.equal(after.checklist.length, 2);
    after = await patchVisit(v.id, { op: 'removeItem', itemId: item.id });
    assert.deepEqual(after.checklist.map((i) => i.text), ['Fever since Monday']);
    await rejects(patchVisit(v.id, { op: 'toggle', itemId: item.id, done: true }), 404, /removed/);
  });

  it('merges notes instead of replacing them', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id);
    await patchVisit(v.id, { op: 'notes', notes: { diagnosis: 'Viral fever' } });
    const after = await patchVisit(v.id, { op: 'notes', notes: { medicines: 'Paracetamol' }, followUpDate: '2026-12-13' });
    assert.equal(after.notes.diagnosis, 'Viral fever');
    assert.equal(after.notes.medicines, 'Paracetamol');
    assert.equal(after.followUpDate, '2026-12-13');
    await rejects(patchVisit(v.id, { op: 'notes', followUpDate: 'next week' }), 400);
  });

  it('changes status and rejects unknown changes', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id);
    assert.equal((await patchVisit(v.id, { op: 'status', status: 'done' })).status, 'done');
    await rejects(patchVisit(v.id, { op: 'status', status: 'cancelled' }), 400);
    await rejects(patchVisit(v.id, { op: 'explode' }), 400, /Unknown/);
    await rejects(patchVisit('missing', { op: 'status', status: 'done' }), 404);
  });

  it('moves the visit’s papers when the visit moves to another person', async () => {
    const ali = await createMember({ name: 'Ali' });
    const sara = await createMember({ name: 'Sara' });
    const v = await newVisit(ali.id);
    const path = uploadPath();
    store.addUpload(path);
    await addFile({ pathname: path, visitId: v.id, kind: 'prescription', title: 'Rx' });
    await patchVisit(v.id, { op: 'details', memberId: sara.id });
    const data = await readData();
    assert.equal(data.visits[0].memberId, sara.id);
    assert.equal(data.files[0].memberId, sara.id);
  });

  it('keeps papers when a visit is deleted', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id);
    const path = uploadPath();
    store.addUpload(path);
    await addFile({ pathname: path, visitId: v.id, kind: 'lab', title: 'Blood test' });
    await deleteVisit(v.id);
    const data = await readData();
    assert.equal(data.visits.length, 0);
    assert.equal(data.files.length, 1);
    assert.equal(data.files[0].visitId, null);
  });
});

describe('papers and recordings', () => {
  it('saves a file, taking type and size from the store, and the visit’s person and date', async () => {
    const m = await createMember({ name: 'Ali' });
    const v = await newVisit(m.id);
    const path = uploadPath('rec.webm');
    store.addUpload(path, 'audio/webm', 99_000);
    const f = await addFile({
      pathname: path, visitId: v.id, memberId: 'ignored', kind: 'audio', title: 'Recording',
      contentType: 'text/html', size: 1,
    });
    assert.equal(f.memberId, m.id);
    assert.equal(f.date, '2026-12-06');
    assert.equal(f.contentType, 'audio/webm');
    assert.equal(f.size, 99_000);
  });

  it('rejects odd paths, missing uploads and duplicates', async () => {
    const m = await createMember({ name: 'Ali' });
    await rejects(addFile({ pathname: 'data/production/family.json', memberId: m.id, kind: 'lab', title: 'x' }), 400);
    await rejects(addFile({ pathname: `uploads/${crypto.randomUUID()}/../x`, memberId: m.id, kind: 'lab', title: 'x' }), 400);
    await rejects(addFile({ pathname: uploadPath(), memberId: m.id, kind: 'lab', title: 'x' }), 404, /not found/);
    const path = uploadPath();
    store.addUpload(path);
    await addFile({ pathname: path, memberId: m.id, kind: 'lab', title: 'x' });
    await rejects(addFile({ pathname: path, memberId: m.id, kind: 'lab', title: 'x' }), 409);
    await rejects(addFile({ pathname: uploadPath(), memberId: m.id, kind: 'selfie', title: 'x' }), 400);
  });

  it('edits and deletes a file, even if the storage delete fails', async () => {
    const m = await createMember({ name: 'Ali' });
    const p1 = uploadPath();
    const p2 = uploadPath();
    store.addUpload(p1);
    store.addUpload(p2);
    const f1 = await addFile({ pathname: p1, memberId: m.id, kind: 'lab', title: 'x' });
    const f2 = await addFile({ pathname: p2, memberId: m.id, kind: 'lab', title: 'y' });
    assert.equal((await updateFile(f1.id, { title: 'CBC', tags: 'blood' })).title, 'CBC');
    await deleteFile(f1.id);
    assert.deepEqual(store.removed, [p1]);
    store.failRemoves();
    await deleteFile(f2.id);
    assert.equal((await readData()).files.length, 0);
  });
});
