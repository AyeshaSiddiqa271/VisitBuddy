import Link from 'next/link';
import {
  ArrowRight,
  CalendarPlus,
  ClipboardList,
  FolderOpen,
  HeartPulse,
  Plus,
  Search,
  Sparkles,
  TriangleAlert,
  Upload,
  UserPlus,
} from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { EmptyNote, SectionHeader, VisitCard } from '@/components/cards';
import { FileCard } from '@/components/FileCard';
import { Greeting, RelativeDay } from '@/components/LocalTime';
import { ageFrom, formatDate, formatDateTime } from '@/lib/format';
import { loadFamily } from '@/lib/server/page-data';
import type { Member, Visit } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** A faint heartbeat line drawn behind the "next visit" card. */
function HeartbeatLine({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 80" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path
        d="M0 40 H120 L135 40 L145 12 L160 68 L172 26 L182 40 H260 L272 40 L280 28 L290 52 L298 40 H400"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1000"
        className="animate-ecg"
      />
    </svg>
  );
}

function NextVisit({ visit, member }: { visit: Visit; member?: Member }) {
  const total = visit.checklist.length;
  const done = visit.checklist.filter((i) => i.done).length;
  return (
    <Link
      href={`/visits/${visit.id}`}
      className="group relative block overflow-hidden rounded-3xl bg-linear-to-br from-teal-600 via-teal-700 to-emerald-800 p-5 text-white shadow-xl shadow-teal-900/15 transition hover:-translate-y-0.5 sm:p-6"
    >
      <HeartbeatLine className="pointer-events-none absolute inset-x-0 bottom-6 h-16 w-full text-white/15" />
      <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
      <span className="relative flex items-start gap-4">
        {member && <Avatar member={member} size="lg" className="ring-4 ring-white/25" />}
        <span className="min-w-0 flex-1">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-100">
            Next visit · <RelativeDay dateTime={visit.dateTime} fallback={formatDate(visit.dateTime)} />
          </span>
          <span className="mt-1 block text-xl font-bold leading-snug sm:text-2xl">
            {member ? `${member.name} · ` : ''}
            {visit.doctor || 'Doctor visit'}
          </span>
          <span className="mt-0.5 block text-sm text-teal-50">
            {formatDateTime(visit.dateTime)}
            {visit.clinic ? ` · ${visit.clinic}` : ''}
          </span>
        </span>
      </span>

      {member?.allergies && (
        <span className="relative mt-4 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Allergic to {member.allergies}</span>
        </span>
      )}

      <span className="relative mt-4 block rounded-2xl bg-white/10 p-3">
        {total ? (
          <>
            <span className="flex items-center justify-between text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                {done} of {total} checklist items done
              </span>
            </span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-white" style={{ width: `${Math.round((done / total) * 100)}%` }} />
            </span>
          </>
        ) : (
          <span className="text-sm">No checklist yet. Add what to ask, tell and bring.</span>
        )}
      </span>
      <span className="relative mt-4 inline-flex items-center gap-1.5 text-sm font-bold">
        Open visit
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </Link>
  );
}

const ACTIONS = [
  { href: '/visits/new', label: 'New visit', hint: 'Plan + checklist', icon: CalendarPlus, tone: 'bg-teal-50 text-teal-700' },
  { href: '/records/upload', label: 'Upload paper', hint: 'Photo, scan, PDF', icon: Upload, tone: 'bg-coral-50 text-coral-600' },
  { href: '/records', label: 'Records', hint: 'Search all', icon: FolderOpen, tone: 'bg-violet-50 text-violet-700' },
] as const;

export default async function HomePage() {
  const data = await loadFamily();
  const byId = new Map(data.members.map((m) => [m.id, m]));
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));
  const upcoming = data.visits
    .filter((v) => v.status === 'planned')
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const past = data.visits
    .filter((v) => v.status === 'done')
    .sort((a, b) => b.dateTime.localeCompare(a.dateTime))
    .slice(0, 5);
  const recentFiles = [...data.files]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);

  if (data.members.length === 0) {
    return (
      <div className="card relative mx-auto mt-4 max-w-xl overflow-hidden text-center sm:p-8">
        <span className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-teal-50" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-coral-50" aria-hidden="true" />
        <div className="relative">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-linear-to-br from-coral-400 to-coral-600 text-white shadow-lg shadow-coral-600/25">
            <HeartPulse className="h-10 w-10 animate-heartbeat" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">Welcome to VisitBuddy</h1>
          <p className="mx-auto mt-2 max-w-md text-slate-600">
            Start by adding the people you take to the doctor: the kids, your parents, yourself.
          </p>
          <ol className="mx-auto mt-6 grid max-w-md gap-2 text-left text-sm">
            {['Add a family member', 'Plan a visit and write the checklist', 'Save every paper and recording'].map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
          <Link href="/members/new" className="btn btn-primary mt-6 min-h-12 px-6 text-base">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            Add the first family member
          </Link>
          <p className="mt-4 text-sm text-slate-500">
            Or{' '}
            <Link href="/smart" className="font-semibold text-teal-700 hover:underline">
              paste your notes and let the AI organize them
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  const [next, ...later] = upcoming;

  return (
    <div>
      <p className="text-sm font-bold text-coral-600">
        <Greeting />
      </p>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your family’s doctor visits</h1>

      <form action="/records" className="relative mt-4">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          name="q"
          type="search"
          placeholder="Search visits and papers, e.g. fever, MRI, Dr. Ahmed"
          aria-label="Search visits and records"
          className="input min-h-13 rounded-full pl-12 shadow-sm"
        />
      </form>

      <div className="mt-5">
        {next ? (
          <NextVisit visit={next} member={byId.get(next.memberId)} />
        ) : (
          <div className="card flex flex-col items-start gap-3 bg-linear-to-br from-white to-teal-50/60 sm:flex-row sm:items-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
              <CalendarPlus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block font-bold">No visit planned</span>
              <span className="block text-sm text-slate-500">Plan the next one and write down what to ask the doctor.</span>
            </span>
            <Link href="/visits/new" className="btn btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Plan a visit
            </Link>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {ACTIONS.map(({ href, label, hint, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className="card flex flex-col items-center gap-2 p-3 text-center transition hover:-translate-y-0.5 hover:border-teal-200 sm:flex-row sm:p-4 sm:text-left"
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight">{label}</span>
              <span className="hidden text-xs text-slate-500 sm:block">{hint}</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="card mt-4 bg-linear-to-br from-teal-600 to-teal-800 text-white sm:flex sm:items-center sm:gap-4" aria-label="AI helper">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="mt-3 block flex-1 sm:mt-0">
          <span className="block text-lg font-bold">Paste messy notes. Get them organized.</span>
          <span className="block text-sm text-teal-50">
            The AI sorts any text into problems, medicines and to-dos. Listen to it, or ask it questions.
          </span>
        </span>
        <span className="mt-4 flex gap-2 sm:mt-0">
          <Link href="/smart" className="btn bg-white text-teal-800 hover:bg-teal-50">
            Smart notes
          </Link>
          <Link href="/ask" className="btn border border-white/40 text-white hover:bg-white/10">
            Ask
          </Link>
        </span>
      </section>

      <SectionHeader
        title="Family"
        action={
          <Link href="/members/new" className="btn btn-ghost px-3 text-teal-700">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add
          </Link>
        }
      />
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {data.members.map((member) => {
          const age = ageFrom(member.birthDate);
          return (
            <li key={member.id} className="shrink-0">
              <Link
                href={`/members/${member.id}`}
                className="card flex w-32 flex-col items-center gap-2 p-3 text-center transition hover:-translate-y-0.5 hover:border-teal-200"
              >
                <Avatar member={member} size="lg" />
                <span className="w-full">
                  <span className="block truncate text-sm font-bold">{member.name}</span>
                  <span className="block truncate text-xs text-slate-500">{age || member.relation}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {later.length > 0 && (
        <>
          <SectionHeader title="Also coming up" />
          <div className="space-y-3">
            {later.map((visit) => (
              <VisitCard key={visit.id} visit={visit} member={byId.get(visit.memberId)} />
            ))}
          </div>
        </>
      )}

      {past.length > 0 && (
        <>
          <SectionHeader title="Recent visits" />
          <div className="space-y-3">
            {past.map((visit) => (
              <VisitCard key={visit.id} visit={visit} member={byId.get(visit.memberId)} />
            ))}
          </div>
        </>
      )}

      {recentFiles.length > 0 && (
        <>
          <SectionHeader
            title="Recently saved"
            action={
              <Link href="/records" className="btn btn-ghost px-3 text-teal-700">
                All records
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {recentFiles.map((file) => (
              <FileCard key={file.id} file={file} memberName={names.get(file.memberId)} members={members} />
            ))}
          </div>
        </>
      )}

      {!next && !later.length && !past.length && (
        <div className="mt-6">
          <EmptyNote>Visits you plan or finish will show up here.</EmptyNote>
        </div>
      )}
    </div>
  );
}
