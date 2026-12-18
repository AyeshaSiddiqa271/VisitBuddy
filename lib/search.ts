import { CHECKLIST_KINDS, type FamilyData, type RecordFile, type Visit } from './types';
import { formatDate, kindLabel } from './format';

export interface SearchQuery {
  q: string;
  memberId: string;
  /** '' = everything, 'visit' = visits only, otherwise a file kind. */
  kind: string;
}

export type SearchResult =
  | { type: 'visit'; date: string; visit: Visit }
  | { type: 'file'; date: string; file: RecordFile };

/** Plain keyword search: every word must appear somewhere in the visit or record. */
export function searchFamily(data: FamilyData, query: SearchQuery): SearchResult[] {
  const terms = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const matches = (parts: string[]) => {
    if (!terms.length) return true;
    const haystack = parts.join(' \n ').toLowerCase();
    return terms.every((t) => haystack.includes(t));
  };

  const results: SearchResult[] = [];

  if (!query.kind || query.kind === 'visit') {
    for (const visit of data.visits) {
      if (query.memberId && visit.memberId !== query.memberId) continue;
      const parts = [
        'visit',
        names.get(visit.memberId) ?? '',
        visit.doctor,
        visit.clinic,
        visit.reason,
        formatDate(visit.dateTime),
        ...Object.values(visit.notes ?? {}),
        ...visit.checklist.flatMap((i) => [
          i.text,
          i.answer,
          CHECKLIST_KINDS.find((k) => k.id === i.kind)?.label ?? '',
        ]),
      ];
      if (matches(parts)) results.push({ type: 'visit', date: visit.dateTime, visit });
    }
  }

  if (query.kind !== 'visit') {
    for (const file of data.files) {
      if (query.memberId && file.memberId !== query.memberId) continue;
      if (query.kind && file.kind !== query.kind) continue;
      const parts = [
        file.title,
        kindLabel(file.kind),
        names.get(file.memberId) ?? '',
        file.doctor,
        file.hospital,
        file.tags,
        file.notes,
        formatDate(file.date),
      ];
      if (matches(parts)) results.push({ type: 'file', date: file.date, file });
    }
  }

  return results.sort((a, b) => b.date.localeCompare(a.date));
}
