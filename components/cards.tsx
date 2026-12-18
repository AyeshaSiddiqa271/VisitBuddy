import Link from 'next/link';
import { CalendarDays, ChevronRight, CircleCheck, MapPin, Stethoscope, TriangleAlert } from 'lucide-react';
import { ageFrom, formatDateTime } from '@/lib/format';
import type { AvatarPerson, Member, Visit } from '@/lib/types';
import { Avatar } from './Avatar';
import { RelativeDay } from './LocalTime';

/** Cards used on several pages (server-rendered, no state). */

export function ChecklistBar({ done, total }: { done: number; total: number }) {
  if (!total) return null;
  const percent = Math.round((done / total) * 100);
  return (
    <span className="mt-2 flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
        <span className="block h-full rounded-full bg-teal-500" style={{ width: `${percent}%` }} />
      </span>
      <span className="shrink-0 text-xs font-semibold text-slate-500">
        Checklist {done}/{total}
      </span>
    </span>
  );
}

export function VisitCard({
  visit,
  memberName,
  member,
}: {
  visit: Visit;
  memberName?: string;
  /** Shows the person's photo or coloured initial. */
  member?: AvatarPerson;
}) {
  const total = visit.checklist.length;
  const done = visit.checklist.filter((i) => i.done).length;
  const name = member?.name ?? memberName;
  const finished = visit.status === 'done';
  return (
    <Link
      href={`/visits/${visit.id}`}
      className="card group flex items-center gap-3 p-3 transition hover:-translate-y-0.5 hover:border-teal-200 sm:p-4"
    >
      {member ? (
        <Avatar member={member} size="md" className={finished ? 'opacity-70' : ''} />
      ) : (
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            finished ? 'bg-stone-100 text-slate-500' : 'bg-teal-50 text-teal-700'
          }`}
        >
          <Stethoscope className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-900">
            {name ? `${name} · ` : ''}
            {visit.doctor || 'Doctor visit'}
          </span>
          {finished ? (
            <span className="chip">
              <CircleCheck className="h-3 w-3" aria-hidden="true" /> Done
            </span>
          ) : (
            <span className="chip bg-coral-50 text-coral-700">
              <RelativeDay dateTime={visit.dateTime} fallback="Upcoming" />
            </span>
          )}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {formatDateTime(visit.dateTime)}
          </span>
          {visit.clinic && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {visit.clinic}
            </span>
          )}
        </span>
        {visit.reason && <span className="mt-1 block truncate text-sm text-slate-600">{visit.reason}</span>}
        {!finished && <ChecklistBar done={done} total={total} />}
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600"
        aria-hidden="true"
      />
    </Link>
  );
}

export function MemberCard({ member }: { member: Member }) {
  const age = ageFrom(member.birthDate);
  return (
    <Link
      href={`/members/${member.id}`}
      className="card group flex items-center gap-3 p-3 transition hover:-translate-y-0.5 hover:border-teal-200 sm:p-4"
    >
      <Avatar member={member} size="lg" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold">{member.name}</span>
        <span className="block text-sm text-slate-500">
          {member.relation}
          {age ? ` · ${age}` : ''}
          {member.bloodGroup ? ` · ${member.bloodGroup}` : ''}
        </span>
        {member.allergies && (
          <span className="mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
            <TriangleAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Allergies: {member.allergies}</span>
          </span>
        )}
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600"
        aria-hidden="true"
      />
    </Link>
  );
}

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 mt-9 flex items-center justify-between gap-3 first:mt-0">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {action}
    </div>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-3xl border-2 border-dashed border-stone-200 bg-white/60 px-4 py-7 text-center text-sm text-slate-500">
      {children}
    </p>
  );
}
