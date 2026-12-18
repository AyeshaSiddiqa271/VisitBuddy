'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CalendarDays, CircleCheck, Download, LoaderCircle, Pencil, RotateCcw, Share2, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '@/lib/client/api';
import { downloadVisitPdf } from '@/lib/client/visit-pdf';
import { ageFrom, formatDateTime } from '@/lib/format';
import type { Member, RecordFile, Visit } from '@/lib/types';
import { Avatar } from './Avatar';
import { RelativeDay } from './LocalTime';
import { ShareVisit } from './ShareVisit';
import { VisitForm } from './VisitForm';

/** Who, when, where, plus the visit's actions (edit, done, PDF, delete). */
export function VisitHeader({
  visit,
  member,
  members,
  files,
}: {
  visit: Visit;
  member: Member;
  members: { id: string; name: string }[];
  files: RecordFile[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState<null | 'status' | 'pdf' | 'delete'>(null);
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return <VisitForm members={members} visit={visit} onDone={() => setEditing(false)} />;
  }

  const run = async (kind: 'status' | 'pdf' | 'delete', work: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const toggleStatus = () =>
    run('status', async () => {
      await api(`/api/visits/${visit.id}`, 'PATCH', {
        op: 'status',
        status: visit.status === 'done' ? 'planned' : 'done',
      });
      router.refresh();
    });

  const pdf = () => run('pdf', () => downloadVisitPdf(visit, member, files));

  const remove = () => {
    if (!window.confirm('Delete this visit? Its notes and checklist are deleted. Saved papers stay in the records.')) {
      return;
    }
    void run('delete', async () => {
      await api(`/api/visits/${visit.id}`, 'DELETE');
      router.push(`/members/${member.id}`);
    });
  };

  const age = ageFrom(member.birthDate);

  return (
    <section className="card">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/members/${member.id}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:underline"
          >
            <Avatar member={member} size="xs" />
            {member.name}
            {age ? ` · ${age}` : ''}
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{visit.doctor || 'Doctor visit'}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              {formatDateTime(visit.dateTime)}
            </span>
            {visit.clinic && <span>{visit.clinic}</span>}
          </p>
        </div>
        {visit.status === 'done' ? (
          <span className="chip">
            <CircleCheck className="h-3 w-3" aria-hidden="true" /> Done
          </span>
        ) : (
          <span className="chip bg-coral-50 text-coral-700">
            <RelativeDay dateTime={visit.dateTime} fallback="Upcoming" />
          </span>
        )}
      </div>

      {visit.reason && <p className="mt-3 whitespace-pre-line text-slate-700">{visit.reason}</p>}
      {member.allergies && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Tell the doctor: allergic to {member.allergies}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={toggleStatus} disabled={busy !== null}>
          {busy === 'status' ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : visit.status === 'done' ? (
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          ) : (
            <CircleCheck className="h-4 w-4" aria-hidden="true" />
          )}
          {visit.status === 'done' ? 'Mark as upcoming' : 'Mark visit done'}
        </button>
        <button
          type="button"
          className={`btn ${sharing ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setSharing((s) => !s)}
          aria-expanded={sharing}
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)} disabled={busy !== null}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit
        </button>
        <button type="button" className="btn btn-secondary" onClick={pdf} disabled={busy !== null}>
          {busy === 'pdf' ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          PDF
        </button>
        <button type="button" className="btn btn-danger ml-auto" onClick={remove} disabled={busy !== null}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Delete</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {sharing && <ShareVisit visitId={visit.id} onClose={() => setSharing(false)} />}
    </section>
  );
}
