import type { Member, RecordFile, Visit } from '@/lib/types';
import { ServiceError } from './errors';
import { readLink, signLink, type LinkPayload } from './links';
import { isWorkspaceActive } from './access';
import { currentWorkspace, readData, runInWorkspace, updateData } from './store';

/** Read-only visit links (WhatsApp) and emergency-card links (QR code). */

export const SHARE_DAYS = [1, 7, 30] as const;

export interface VisitShare {
  token: string;
  expiresAt: string;
  visit: Visit;
  member: Member;
}

export async function createVisitShare(visitId: string, days: unknown): Promise<VisitShare> {
  const length = Number(days ?? 7);
  if (!(SHARE_DAYS as readonly number[]).includes(length)) {
    throw new ServiceError('Choose how long the link should work: 1, 7 or 30 days.', 400);
  }
  const data = await readData();
  const visit = data.visits.find((v) => v.id === visitId);
  const member = visit && data.members.find((m) => m.id === visit.memberId);
  if (!visit || !member) throw new ServiceError('That visit was not found.', 404);

  const expiresAt = Math.floor(Date.now() / 1000) + length * 24 * 60 * 60;
  const ws = await currentWorkspace();
  const token = signLink('visit', { id: visit.id, version: visit.shareVersion ?? 0, expiresAt, ws });
  return { token, expiresAt: new Date(expiresAt * 1000).toISOString(), visit, member };
}

/** Cancels every link sent for this visit so far. */
export async function stopVisitShares(visitId: string): Promise<{ ok: true }> {
  return updateData((data) => {
    const visit = data.visits.find((v) => v.id === visitId);
    if (!visit) throw new ServiceError('That visit was not found.', 404);
    visit.shareVersion = (visit.shareVersion ?? 0) + 1;
    return { ok: true as const };
  });
}

export interface SharedVisit {
  visit: Visit;
  member: Member;
  files: RecordFile[];
  expiresAt: string;
}

/** What a share link opens, or null when the link is wrong, expired or stopped. */
export async function findSharedVisit(token: string): Promise<SharedVisit | null> {
  const link = readLink(token, 'visit');
  if (!link || !(await isWorkspaceActive(link.ws))) return null;
  return runInWorkspace(link.ws, () => loadSharedVisit(link));
}

async function loadSharedVisit(link: LinkPayload): Promise<SharedVisit | null> {
  const data = await readData();
  const visit = data.visits.find((v) => v.id === link.id);
  if (!visit || (visit.shareVersion ?? 0) !== link.version) return null;
  const member = data.members.find((m) => m.id === visit.memberId);
  if (!member) return null;
  const files = data.files
    .filter((f) => f.visitId === visit.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { visit, member, files, expiresAt: new Date(link.expiresAt * 1000).toISOString() };
}

/** The emergency card link for the QR code. Stays the same until the QR code is reset. */
export function cardToken(member: Member, ws: string): string {
  return signLink('card', { id: member.id, version: member.cardVersion ?? 0, expiresAt: 0, ws });
}

export async function resetCard(memberId: string): Promise<{ ok: true }> {
  return updateData((data) => {
    const member = data.members.find((m) => m.id === memberId);
    if (!member) throw new ServiceError('That family member was not found.', 404);
    member.cardVersion = (member.cardVersion ?? 0) + 1;
    return { ok: true as const };
  });
}

export async function findCardMember(token: string): Promise<Member | null> {
  const link = readLink(token, 'card');
  if (!link || !(await isWorkspaceActive(link.ws))) return null;
  return runInWorkspace(link.ws, async () => {
    const data = await readData();
    const member = data.members.find((m) => m.id === link.id);
    return member && (member.cardVersion ?? 0) === link.version ? member : null;
  });
}
