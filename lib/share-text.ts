import { ageFrom, formatDate, formatDateTime } from './format';
import { NOTE_FIELDS, type Member, type Visit } from './types';

const MAX_FIELD = 400;

const clip = (value: string) => {
  const text = value.trim().replace(/\n{3,}/g, '\n\n');
  return text.length > MAX_FIELD ? `${text.slice(0, MAX_FIELD - 1).trimEnd()}…` : text;
};

/**
 * The WhatsApp message for a visit: the important parts as text (readable
 * even without opening the link), then the read-only link. *bold* is
 * WhatsApp's own formatting.
 */
export function visitShareMessage(visit: Visit, member: Member, url: string, expiresAt: string): string {
  const age = ageFrom(member.birthDate);
  const lines: string[] = [
    `*Doctor visit: ${member.name}${age ? ` (${age})` : ''}*`,
    [visit.doctor, visit.clinic, formatDateTime(visit.dateTime)].filter(Boolean).join(' · '),
  ];
  if (member.allergies) lines.push(`Allergies: ${clip(member.allergies)}`);
  if (visit.reason) lines.push(`Reason: ${clip(visit.reason)}`);

  const notes = NOTE_FIELDS.filter((f) => visit.notes?.[f.id]?.trim());
  if (notes.length || visit.followUpDate) lines.push('');
  for (const field of notes) lines.push(`*${field.label}:* ${clip(visit.notes[field.id])}`);
  if (visit.followUpDate) lines.push(`*Follow-up date:* ${formatDate(visit.followUpDate)}`);

  const answered = visit.checklist.filter((i) => i.kind === 'ask' && i.answer.trim());
  if (answered.length) {
    lines.push('', '*Questions answered:*');
    for (const item of answered) lines.push(`- ${clip(item.text)} → ${clip(item.answer)}`);
  }
  const total = visit.checklist.length;
  if (total) {
    const done = visit.checklist.filter((i) => i.done).length;
    lines.push('', `Checklist: ${done} of ${total} done`);
  }

  lines.push('', `Full visit with photos (read-only, until ${formatDate(expiresAt)}):`, url);
  return lines.join('\n');
}

export const whatsappUrl = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;
