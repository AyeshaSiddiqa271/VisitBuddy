import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MEMBER_COLORS, colorOf, nextFreeColor } from '@/lib/colors';
import { ServiceError } from '@/lib/server/errors';
import {
  addFile,
  createMember,
  deleteMember,
  removeMemberPhoto,
  setMemberPhoto,
  updateMember,
} from '@/lib/server/family';
import { readData } from '@/lib/server/store';
import { photoSrc } from '@/lib/types';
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

describe('member colours', () => {
  it('gives each new person a colour nobody has yet', async () => {
    const a = await createMember({ name: 'Ali' });
    const b = await createMember({ name: 'Sara' });
    const c = await createMember({ name: 'Omar' });
    assert.deepEqual([a.color, b.color, c.color], MEMBER_COLORS.slice(0, 3).map((x) => x.id));
  });

  it('keeps a chosen colour and lets it change', async () => {
    const m = await createMember({ name: 'Ali', color: 'violet' });
    assert.equal(m.color, 'violet');
    assert.equal((await updateMember(m.id, { color: 'rose' })).color, 'rose');
    await rejects(updateMember(m.id, { color: 'gold' }), 400, /colour/);
    await rejects(createMember({ name: 'X', color: 'gold' }), 400, /colour/);
  });

  it('falls back to a steady colour for older members, and repeats once all are used', () => {
    const old = { id: 'f2f0c1d6-0000-4000-8000-000000000001' };
    assert.equal(colorOf(old).id, colorOf(old).id);
    assert.equal(colorOf({ id: 'x', color: 'amber' }).id, 'amber');
    const all = MEMBER_COLORS.map((c) => c.id);
    assert.equal(nextFreeColor(all), MEMBER_COLORS[0].id);
  });
});

describe('profile photos', () => {
  it('sets, replaces and removes a photo, deleting the old files', async () => {
    const m = await createMember({ name: 'Ali' });
    const first = uploadPath('photo.jpg');
    store.addUpload(first, 'image/jpeg', 40_000);
    const withPhoto = await setMemberPhoto(m.id, { pathname: first });
    assert.equal(withPhoto.photo?.pathname, first);
    assert.equal(withPhoto.photo?.contentType, 'image/jpeg');
    assert.ok(photoSrc(withPhoto)?.startsWith(`/api/members/${m.id}/photo?v=`), photoSrc(withPhoto) ?? 'no src');

    const second = uploadPath('photo.jpg');
    store.addUpload(second, 'image/jpeg', 50_000);
    await setMemberPhoto(m.id, { pathname: second });
    assert.deepEqual(store.removed, [first], 'the replaced photo is deleted from storage');

    const cleared = await removeMemberPhoto(m.id);
    assert.equal(cleared.photo, undefined);
    assert.equal(photoSrc(cleared), null);
    assert.deepEqual(store.removed, [first, second]);
  });

  it('refuses bad or missing uploads and non-images', async () => {
    const m = await createMember({ name: 'Ali' });
    await rejects(setMemberPhoto(m.id, { pathname: '../etc/passwd' }), 400, /Invalid upload/);
    await rejects(setMemberPhoto(m.id, { pathname: uploadPath() }), 404, /not found/);
    const pdf = uploadPath('scan.pdf');
    store.addUpload(pdf, 'application/pdf');
    await rejects(setMemberPhoto(m.id, { pathname: pdf }), 400, /image/);
    const huge = uploadPath('big.jpg');
    store.addUpload(huge, 'image/jpeg', 11 * 1024 * 1024);
    await rejects(setMemberPhoto(m.id, { pathname: huge }), 400, /too big/);
    const fine = uploadPath('ok.jpg');
    store.addUpload(fine, 'image/jpeg', 30_000);
    await rejects(setMemberPhoto('nobody', { pathname: fine }), 404, /not found/);
  });

  it('never shares one stored file between a photo and a paper', async () => {
    const m = await createMember({ name: 'Ali' });
    const paper = uploadPath('rx.jpg');
    store.addUpload(paper);
    await addFile({ pathname: paper, memberId: m.id, kind: 'prescription', title: 'Rx' });
    await rejects(setMemberPhoto(m.id, { pathname: paper }), 409);

    const photo = uploadPath('photo.jpg');
    store.addUpload(photo);
    await setMemberPhoto(m.id, { pathname: photo });
    await rejects(addFile({ pathname: photo, memberId: m.id, kind: 'other', title: 'X' }), 409);
    const other = await createMember({ name: 'Sara' });
    await rejects(setMemberPhoto(other.id, { pathname: photo }), 409);
  });

  it('deletes the photo when the person is removed', async () => {
    const m = await createMember({ name: 'Ali' });
    const photo = uploadPath('photo.jpg');
    store.addUpload(photo);
    await setMemberPhoto(m.id, { pathname: photo });
    await deleteMember(m.id);
    assert.deepEqual(store.removed, [photo]);
    assert.equal((await readData()).members.length, 0);
  });
});
