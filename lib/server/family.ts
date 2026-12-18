import { randomUUID } from 'node:crypto';
import {
  CHECKLIST_KINDS,
  FILE_KINDS,
  NOTE_FIELDS,
  RELATIONS,
  emptyNotes,
  type ChecklistItem,
  type ChecklistKind,
  type FamilyData,
  type FileKind,
  type Member,
  type RecordFile,
  type Visit,
  type VisitStatus,
} from '@/lib/types';
import { MEMBER_COLOR_IDS, nextFreeColor } from '@/lib/colors';
import { ServiceError } from './errors';
import { removeFile, statFile, updateData } from './store';

/** Every change to the family data goes through these functions. */

type Body = Record<string, unknown>;

const nowIso = () => new Date().toISOString();
const has = (body: Body, key: string) => Object.prototype.hasOwnProperty.call(body, key);

function text(value: unknown, max: number, label: string): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new ServiceError(`${label} must be text.`, 400);
  const trimmed = value.replace(/\r\n/g, '\n').trim();
  if (trimmed.length > max) {
    throw new ServiceError(`${label} is too long (at most ${max} characters).`, 400);
  }
  return trimmed;
}

function required(value: unknown, max: number, label: string): string {
  const result = text(value, max, label);
  if (!result) throw new ServiceError(`${label} is required.`, 400);
  return result;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as T;
  throw new ServiceError(`Choose a valid ${label}.`, 400);
}

function dateOnly(value: unknown, label: string): string {
  const result = text(value, 10, label);
  if (!result) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(Date.parse(result))) {
    throw new ServiceError(`${label} is not a valid date.`, 400);
  }
  return result;
}

function dateTime(value: unknown, label: string): string {
  const result = required(value, 16, label);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(result) || Number.isNaN(Date.parse(result))) {
    throw new ServiceError(`${label} is not a valid date and time.`, 400);
  }
  return result;
}

function findMember(data: FamilyData, id: unknown): Member {
  const member = data.members.find((m) => m.id === id);
  if (!member) throw new ServiceError('That family member was not found.', 404);
  return member;
}

function findVisit(data: FamilyData, id: unknown): Visit {
  const visit = data.visits.find((v) => v.id === id);
  if (!visit) throw new ServiceError('That visit was not found.', 404);
  return visit;
}

function findFile(data: FamilyData, id: unknown): RecordFile {
  const file = data.files.find((f) => f.id === id);
  if (!file) throw new ServiceError('That record was not found.', 404);
  return file;
}

const RELATION_IDS = RELATIONS as readonly string[];
const CHECKLIST_IDS = CHECKLIST_KINDS.map((k) => k.id) as readonly ChecklistKind[];
const FILE_KIND_IDS = FILE_KINDS.map((k) => k.id) as readonly FileKind[];
const NOTE_FIELD_IDS = NOTE_FIELDS.map((f) => f.id);
const MAX_CHECKLIST = 100;

// ---------------------------------------------------------------- members

const MEMBER_FIELDS = {
  birthDate: (v: unknown) => dateOnly(v, 'Birth date'),
  bloodGroup: (v: unknown) => text(v, 10, 'Blood group'),
  allergies: (v: unknown) => text(v, 500, 'Allergies'),
  conditions: (v: unknown) => text(v, 500, 'Health conditions'),
  medicines: (v: unknown) => text(v, 1000, 'Regular medicines'),
  emergencyContacts: (v: unknown) => text(v, 300, 'Emergency contacts'),
  notes: (v: unknown) => text(v, 2000, 'Notes'),
} as const;

function colorId(value: unknown): string {
  return oneOf(value, MEMBER_COLOR_IDS, 'colour');
}

export async function createMember(body: Body): Promise<Member> {
  const now = nowIso();
  const color = body.color ? colorId(body.color) : '';
  const member: Member = {
    id: randomUUID(),
    name: required(body.name, 80, 'Name'),
    relation: oneOf(body.relation ?? 'Other', RELATION_IDS, 'relation') as Member['relation'],
    birthDate: MEMBER_FIELDS.birthDate(body.birthDate),
    bloodGroup: MEMBER_FIELDS.bloodGroup(body.bloodGroup),
    allergies: MEMBER_FIELDS.allergies(body.allergies),
    conditions: MEMBER_FIELDS.conditions(body.conditions),
    medicines: MEMBER_FIELDS.medicines(body.medicines),
    emergencyContacts: MEMBER_FIELDS.emergencyContacts(body.emergencyContacts),
    notes: MEMBER_FIELDS.notes(body.notes),
    createdAt: now,
    updatedAt: now,
  };
  return updateData((data) => {
    // Each new person gets a colour nobody has yet, unless one was chosen.
    member.color = color || nextFreeColor(data.members.map((m) => m.color));
    data.members.push(member);
    return member;
  });
}

export async function updateMember(id: string, body: Body): Promise<Member> {
  const changes: Partial<Member> = {};
  if (has(body, 'name')) changes.name = required(body.name, 80, 'Name');
  if (has(body, 'relation')) {
    changes.relation = oneOf(body.relation, RELATION_IDS, 'relation') as Member['relation'];
  }
  for (const [key, parse] of Object.entries(MEMBER_FIELDS)) {
    if (has(body, key)) (changes as Record<string, string>)[key] = parse(body[key]);
  }
  if (has(body, 'color')) changes.color = colorId(body.color);
  return updateData((data) => {
    const member = findMember(data, id);
    Object.assign(member, changes, { updatedAt: nowIso() });
    return member;
  });
}

export async function deleteMember(id: string): Promise<{ ok: true }> {
  const removed = await updateData((data) => {
    const member = findMember(data, id);
    const linked =
      data.visits.some((v) => v.memberId === id) || data.files.some((f) => f.memberId === id);
    if (linked) {
      throw new ServiceError('Delete this person’s visits and records first.', 409);
    }
    data.members = data.members.filter((m) => m.id !== id);
    return member;
  });
  if (removed.photo) await removeQuietly(removed.photo.pathname);
  return { ok: true };
}

/** Biggest profile photo accepted (the app shrinks photos to about 100 KB before upload). */
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Sets (or replaces) a member's profile photo from a finished upload. */
export async function setMemberPhoto(id: string, body: Body): Promise<Member> {
  const pathname = required(body.pathname, 200, 'Upload path');
  if (!isUploadPathname(pathname)) throw new ServiceError('Invalid upload path.', 400);
  let stored: Awaited<ReturnType<typeof statFile>>;
  try {
    stored = await statFile(pathname);
  } catch {
    throw new ServiceError('The uploaded photo was not found. Please try again.', 404);
  }
  if (!stored.contentType.startsWith('image/')) throw new ServiceError('A profile photo must be an image.', 400);
  if (stored.size > MAX_PHOTO_BYTES) throw new ServiceError('This photo is too big (the limit is 10 MB).', 400);

  const { member, old } = await updateData((data) => {
    const member = findMember(data, id);
    // Never point a photo at a file that something else owns (deleting one would delete the other).
    const inUse =
      data.files.some((f) => f.pathname === pathname) ||
      data.members.some((m) => m.id !== id && m.photo?.pathname === pathname);
    if (inUse) throw new ServiceError('This file is already saved somewhere else.', 409);
    const old = member.photo?.pathname !== pathname ? member.photo?.pathname : undefined;
    const now = nowIso();
    member.photo = { pathname, contentType: stored.contentType, size: stored.size, updatedAt: now };
    member.updatedAt = now;
    return { member, old };
  });
  if (old) await removeQuietly(old);
  return member;
}

export async function removeMemberPhoto(id: string): Promise<Member> {
  const { member, old } = await updateData((data) => {
    const member = findMember(data, id);
    const old = member.photo?.pathname;
    delete member.photo;
    member.updatedAt = nowIso();
    return { member, old };
  });
  if (old) await removeQuietly(old);
  return member;
}

/** Deletes a stored file; a leftover blob is only wasted space, so failures are logged, not thrown. */
async function removeQuietly(pathname: string): Promise<void> {
  try {
    await removeFile(pathname);
  } catch (err) {
    console.error('[visitbuddy] blob delete failed:', err instanceof Error ? err.name : typeof err);
  }
}

// ---------------------------------------------------------------- visits

function checklistItem(raw: unknown): ChecklistItem {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Body;
  return {
    id: randomUUID(),
    kind: oneOf(value.kind, CHECKLIST_IDS, 'checklist group'),
    text: required(value.text, 300, 'Checklist item'),
    done: false,
    answer: '',
  };
}

export async function createVisit(body: Body): Promise<Visit> {
  const rawChecklist = Array.isArray(body.checklist) ? body.checklist : [];
  if (rawChecklist.length > MAX_CHECKLIST) {
    throw new ServiceError(`A checklist can hold at most ${MAX_CHECKLIST} items.`, 400);
  }
  const now = nowIso();
  const visit: Visit = {
    id: randomUUID(),
    memberId: required(body.memberId, 64, 'Family member'),
    doctor: text(body.doctor, 120, 'Doctor'),
    clinic: text(body.clinic, 160, 'Clinic or hospital'),
    dateTime: dateTime(body.dateTime, 'Visit date and time'),
    reason: text(body.reason, 500, 'Reason for the visit'),
    status: 'planned',
    checklist: rawChecklist.map(checklistItem),
    notes: emptyNotes(),
    followUpDate: '',
    createdAt: now,
    updatedAt: now,
  };
  return updateData((data) => {
    findMember(data, visit.memberId);
    data.visits.push(visit);
    return visit;
  });
}

/**
 * Small, targeted changes, so the wife ticking an item and the dad typing notes
 * at the same time never undo each other.
 */
export async function patchVisit(id: string, body: Body): Promise<Visit> {
  const op = body.op;
  let apply: (visit: Visit, data: FamilyData) => void;

  switch (op) {
    case 'details': {
      const changes: Partial<Visit> = {};
      if (has(body, 'memberId')) changes.memberId = required(body.memberId, 64, 'Family member');
      if (has(body, 'doctor')) changes.doctor = text(body.doctor, 120, 'Doctor');
      if (has(body, 'clinic')) changes.clinic = text(body.clinic, 160, 'Clinic or hospital');
      if (has(body, 'dateTime')) changes.dateTime = dateTime(body.dateTime, 'Visit date and time');
      if (has(body, 'reason')) changes.reason = text(body.reason, 500, 'Reason for the visit');
      apply = (visit, data) => {
        if (changes.memberId && changes.memberId !== visit.memberId) {
          findMember(data, changes.memberId);
          // The visit's files follow it to the other person.
          for (const file of data.files) {
            if (file.visitId === visit.id) file.memberId = changes.memberId;
          }
        }
        Object.assign(visit, changes);
      };
      break;
    }
    case 'status': {
      const status = oneOf<VisitStatus>(body.status, ['planned', 'done'], 'status');
      apply = (visit) => {
        visit.status = status;
      };
      break;
    }
    case 'notes': {
      const raw = (body.notes && typeof body.notes === 'object' ? body.notes : {}) as Body;
      const notes: Partial<Visit['notes']> = {};
      for (const field of NOTE_FIELD_IDS) {
        if (has(raw, field)) notes[field] = text(raw[field], 5000, 'Note');
      }
      const followUpDate = has(body, 'followUpDate')
        ? dateOnly(body.followUpDate, 'Follow-up date')
        : undefined;
      apply = (visit) => {
        visit.notes = { ...emptyNotes(), ...visit.notes, ...notes };
        if (followUpDate !== undefined) visit.followUpDate = followUpDate;
      };
      break;
    }
    case 'toggle': {
      const done = body.done === true;
      apply = (visit) => {
        const item = visit.checklist.find((i) => i.id === body.itemId);
        if (!item) throw new ServiceError('That checklist item was removed.', 404);
        item.done = done;
      };
      break;
    }
    case 'answer': {
      const answer = text(body.answer, 1000, 'Answer');
      apply = (visit) => {
        const item = visit.checklist.find((i) => i.id === body.itemId);
        if (!item) throw new ServiceError('That checklist item was removed.', 404);
        item.answer = answer;
      };
      break;
    }
    case 'addItem': {
      const item = checklistItem(body);
      apply = (visit) => {
        if (visit.checklist.length >= MAX_CHECKLIST) {
          throw new ServiceError(`A checklist can hold at most ${MAX_CHECKLIST} items.`, 400);
        }
        visit.checklist.push(item);
      };
      break;
    }
    case 'removeItem': {
      apply = (visit) => {
        visit.checklist = visit.checklist.filter((i) => i.id !== body.itemId);
      };
      break;
    }
    default:
      throw new ServiceError('Unknown change.', 400);
  }

  return updateData((data) => {
    const visit = findVisit(data, id);
    apply(visit, data);
    visit.updatedAt = nowIso();
    return visit;
  });
}

/** Deletes the visit; its files stay in the records, no longer linked to it. */
export async function deleteVisit(id: string): Promise<{ ok: true }> {
  return updateData((data) => {
    findVisit(data, id);
    data.visits = data.visits.filter((v) => v.id !== id);
    for (const file of data.files) {
      if (file.visitId === id) file.visitId = null;
    }
    return { ok: true as const };
  });
}

// ---------------------------------------------------------------- files

const UPLOAD_PATH = /^uploads\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/;

export function isUploadPathname(pathname: unknown): pathname is string {
  return typeof pathname === 'string' && UPLOAD_PATH.test(pathname);
}

const FILE_TEXT_FIELDS = {
  title: (v: unknown) => required(v, 120, 'Title'),
  date: (v: unknown) => dateOnly(v, 'Date'),
  doctor: (v: unknown) => text(v, 120, 'Doctor'),
  hospital: (v: unknown) => text(v, 160, 'Clinic or hospital'),
  tags: (v: unknown) => text(v, 300, 'Keywords'),
  notes: (v: unknown) => text(v, 2000, 'Notes'),
} as const;

export async function addFile(body: Body): Promise<RecordFile> {
  if (!isUploadPathname(body.pathname)) throw new ServiceError('Invalid upload.', 400);
  const pathname = body.pathname;
  // Check what was typed first, then ask the store (it is slower).
  const details = {
    memberId: text(body.memberId, 64, 'Family member'),
    visitId: body.visitId ? text(body.visitId, 64, 'Visit') : null,
    kind: oneOf(body.kind, FILE_KIND_IDS, 'record type'),
    title: FILE_TEXT_FIELDS.title(body.title),
    date: FILE_TEXT_FIELDS.date(body.date),
    doctor: FILE_TEXT_FIELDS.doctor(body.doctor),
    hospital: FILE_TEXT_FIELDS.hospital(body.hospital),
    tags: FILE_TEXT_FIELDS.tags(body.tags),
    notes: FILE_TEXT_FIELDS.notes(body.notes),
  };

  // Trust the store, not the browser, for what was uploaded.
  let stored: Awaited<ReturnType<typeof statFile>>;
  try {
    stored = await statFile(pathname);
  } catch {
    throw new ServiceError('The uploaded file was not found. Please upload it again.', 404);
  }

  const file: RecordFile = {
    id: randomUUID(),
    ...details,
    pathname,
    contentType: stored.contentType || 'application/octet-stream',
    size: stored.size,
    createdAt: nowIso(),
  };

  return updateData((data) => {
    if (file.visitId) {
      const visit = findVisit(data, file.visitId);
      file.memberId = visit.memberId;
      if (!file.date) file.date = visit.dateTime.slice(0, 10);
    }
    findMember(data, file.memberId);
    if (!file.date) file.date = file.createdAt.slice(0, 10);
    if (
      data.files.some((f) => f.pathname === file.pathname) ||
      data.members.some((m) => m.photo?.pathname === file.pathname)
    ) {
      throw new ServiceError('This file is already saved.', 409);
    }
    data.files.push(file);
    return file;
  });
}

export async function updateFile(id: string, body: Body): Promise<RecordFile> {
  const changes: Partial<RecordFile> = {};
  for (const [key, parse] of Object.entries(FILE_TEXT_FIELDS)) {
    if (has(body, key)) (changes as Record<string, string>)[key] = parse(body[key]);
  }
  if (has(body, 'kind')) changes.kind = oneOf(body.kind, FILE_KIND_IDS, 'record type');
  const memberId = has(body, 'memberId') ? required(body.memberId, 64, 'Family member') : null;
  return updateData((data) => {
    const file = findFile(data, id);
    if (memberId && memberId !== file.memberId) {
      if (file.visitId) {
        throw new ServiceError('This paper belongs to a visit. Change the person on the visit instead.', 409);
      }
      findMember(data, memberId);
      file.memberId = memberId;
    }
    Object.assign(file, changes);
    return file;
  });
}

export async function deleteFile(id: string): Promise<{ ok: true }> {
  const removed = await updateData((data) => {
    const file = findFile(data, id);
    data.files = data.files.filter((f) => f.id !== id);
    return file;
  });
  await removeQuietly(removed.pathname);
  return { ok: true };
}
