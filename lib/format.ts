import { FILE_KINDS, type FileKind } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-04' or '2026-12-04T09:30' -> '4 Dec 2026'. Dates are kept as typed, never shifted by time zone. */
export function formatDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!m) return value || '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** '2026-12-04T14:05' -> '2:05 PM' */
export function formatTime(value: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(value || '');
  if (!m) return '';
  const hours = Number(m[1]);
  return `${hours % 12 || 12}:${m[2]} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function formatDateTime(value: string): string {
  const time = formatTime(value);
  return time ? `${formatDate(value)}, ${time}` : formatDate(value);
}

/** Age from a YYYY-MM-DD birth date: '7 yrs', '8 months', or ''. */
export function ageFrom(birthDate: string, today: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate || '');
  if (!m) return '';
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - mo);
  if (today.getDate() < d) months -= 1;
  if (months < 0) return '';
  if (months < 24) return `${months} month${months === 1 ? '' : 's'}`;
  return `${Math.floor(months / 12)} yrs`;
}

export function fileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function kindLabel(kind: FileKind | string): string {
  return FILE_KINDS.find((k) => k.id === kind)?.label ?? 'Other';
}

/** Today's date on this device as YYYY-MM-DD. */
export function todayLocal(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function fileCategory(contentType: string): 'image' | 'audio' | 'pdf' | 'other' {
  const type = (contentType || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('audio/') || type.startsWith('video/')) return 'audio';
  if (type === 'application/pdf') return 'pdf';
  return 'other';
}

/**
 * How far a visit's day is from today, in plain words: 'Today', 'Tomorrow',
 * 'Yesterday', 'In 3 days', '2 days ago'; '' when more than 2 weeks away.
 * Both dates are local calendar days (YYYY-MM-DD...), so no time-zone shifts.
 */
export function relativeDay(dateTime: string, today: string): string {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateTime || '');
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(today || '');
  if (!a || !b) return '';
  const day = (m: RegExpExecArray) => Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000;
  const diff = Math.round(day(a) - day(b));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff <= 14) return `In ${diff} days`;
  if (diff < -1 && diff >= -14) return `${-diff} days ago`;
  return '';
}

/** 'Good morning' / 'Good afternoon' / 'Good evening' for a local hour. */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}
