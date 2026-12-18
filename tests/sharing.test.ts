import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addFile, createMember, createVisit, deleteVisit, patchVisit, updateFile } from '@/lib/server/family';
import { ServiceError } from '@/lib/server/errors';
import {
  cardToken,
  createVisitShare,
  findCardMember,
  findSharedVisit,
  resetCard,
  stopVisitShares,
} from '@/lib/server/sharing';
import { readData } from '@/lib/server/store';
import { visitShareMessage, whatsappUrl } from '@/lib/share-text';
import { uploadPath, useMemoryStore } from './helpers/memory-store';

let store: ReturnType<typeof useMemoryStore>;
beforeEach(() => {
  process.env.AUTH_SECRET = 'k'.repeat(40);
  store = useMemoryStore();
});
afterEach(() => {
  store.reset();
  delete process.env.AUTH_SECRET;
});

async function setup() {
  const member = await createMember({ name: 'Ali', birthDate: '2019-05-10', allergies: 'Penicillin', emergencyContacts: 'Mum: 0500' });
  const visit = await createVisit({
    memberId: member.id,
    doctor: 'Dr. Sara',
    clinic: 'Kids Clinic',
    dateTime: '2026-12-06T10:00',
    checklist: [{ kind: 'ask', text: 'School?' }],
  });
  const path = uploadPath();
  store.addUpload(path);
  const file = await addFile({ pathname: path, visitId: visit.id, kind: 'prescription', title: 'Rx' });
  return { member, visit, file };
}

describe('sharing a visit', () => {
  it('makes a link that opens the visit, its person and its papers', async () => {
    const { visit, file } = await setup();
    const share = await createVisitShare(visit.id, 7);
    const days = (Date.parse(share.expiresAt) - Date.now()) / 86400000;
    assert.ok(days > 6.9 && days <= 7, `expires in ${days} days`);
    const shared = await findSharedVisit(share.token);
    assert.equal(shared?.visit.id, visit.id);
    assert.equal(shared?.member.name, 'Ali');
    assert.deepEqual(shared?.files.map((f) => f.id), [file.id]);
  });

  it('only allows 1, 7 or 30 days, and only for real visits', async () => {
    const { visit } = await setup();
    await assert.rejects(createVisitShare(visit.id, 365), ServiceError);
    await assert.rejects(createVisitShare('nope', 7), /not found/);
  });

  it('“Stop sharing” cancels every link sent, and new links work again', async () => {
    const { visit } = await setup();
    const first = await createVisitShare(visit.id, 7);
    await stopVisitShares(visit.id);
    assert.equal(await findSharedVisit(first.token), null);
    const second = await createVisitShare(visit.id, 1);
    assert.ok(await findSharedVisit(second.token));
  });

  it('a link to a deleted visit stops working', async () => {
    const { visit } = await setup();
    const share = await createVisitShare(visit.id, 7);
    await deleteVisit(visit.id);
    assert.equal(await findSharedVisit(share.token), null);
  });

  it('writes a WhatsApp message with the notes, answers and link', async () => {
    const { visit, member } = await setup();
    await patchVisit(visit.id, { op: 'notes', notes: { diagnosis: 'Viral throat infection', medicines: 'Paracetamol' } });
    await patchVisit(visit.id, { op: 'answer', itemId: visit.checklist[0].id, answer: 'After two days' });
    const share = await createVisitShare(visit.id, 7);
    const message = visitShareMessage(share.visit, member, 'https://x.test/s/abc', share.expiresAt);
    for (const part of ['*Doctor visit: Ali', 'Dr. Sara', 'Allergies: Penicillin', '*Diagnosis:* Viral throat infection',
      '*Medicines:* Paracetamol', 'School? → After two days', 'Checklist: 0 of 1 done', 'https://x.test/s/abc']) {
      assert.ok(message.includes(part), `message should include "${part}"\n${message}`);
    }
    assert.ok(whatsappUrl(message).startsWith('https://wa.me/?text=*Doctor%20visit'));
  });

  it('keeps long notes short in the message', async () => {
    const { visit, member } = await setup();
    await patchVisit(visit.id, { op: 'notes', notes: { doctorSaid: 'word '.repeat(500) } });
    const share = await createVisitShare(visit.id, 7);
    const message = visitShareMessage(share.visit, member, 'u', share.expiresAt);
    assert.ok(message.length < 1000);
    assert.ok(message.includes('…'));
  });
});

describe('emergency card', () => {
  it('has a QR link that stays the same until it is reset', async () => {
    const { member } = await setup();
    const fresh = (await readData()).members[0];
    assert.equal(cardToken(fresh, 'admin'), cardToken(member, 'admin'));
    assert.equal((await findCardMember(cardToken(fresh, 'admin')))?.emergencyContacts, 'Mum: 0500');

    await resetCard(member.id);
    const after = (await readData()).members[0];
    assert.equal(await findCardMember(cardToken(member, 'admin')), null, 'old printed cards stop working');
    assert.equal((await findCardMember(cardToken(after, 'admin')))?.id, member.id);
  });

  it('a visit link does not open a card, and the reverse', async () => {
    const { member, visit } = await setup();
    const share = await createVisitShare(visit.id, 7);
    assert.equal(await findCardMember(share.token), null);
    assert.equal(await findSharedVisit(cardToken(member, 'admin')), null);
  });
});

describe('editing a paper', () => {
  it('moves a loose paper to another person, but not one saved in a visit', async () => {
    const { file } = await setup();
    const sara = await createMember({ name: 'Sara' });
    await assert.rejects(updateFile(file.id, { memberId: sara.id }), /belongs to a visit/);

    const path = uploadPath();
    store.addUpload(path);
    const loose = await addFile({ pathname: path, memberId: (await readData()).members[0].id, kind: 'lab', title: 'CBC' });
    const moved = await updateFile(loose.id, { memberId: sara.id, title: 'CBC blood test', date: '2026-11-30' });
    assert.equal(moved.memberId, sara.id);
    assert.equal(moved.title, 'CBC blood test');
    await assert.rejects(updateFile(loose.id, { memberId: 'nobody' }), /not found/);
    await assert.rejects(updateFile(loose.id, { title: '' }), /required/);
  });
});
