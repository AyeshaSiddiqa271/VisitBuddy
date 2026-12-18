import type { Metadata } from 'next';
import { Check, FileAudio, FileText, Paperclip, TriangleAlert } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ageFrom, fileCategory, formatDate, formatDateTime, kindLabel } from '@/lib/format';
import { findSharedVisit } from '@/lib/server/sharing';
import { CHECKLIST_KINDS, NOTE_FIELDS } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Shared doctor visit · VisitBuddy',
  robots: { index: false, follow: false },
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen pb-10">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <Logo />
          <span className="chip">Read-only</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-5">{children}</main>
    </div>
  );
}

/** A visit opened from a WhatsApp link: everything, read-only, no family code. */
export default async function SharedVisitPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await findSharedVisit(token);

  if (!shared) {
    return (
      <Shell>
        <div className="card text-center">
          <h1 className="text-lg font-semibold">This link no longer works</h1>
          <p className="mt-2 text-slate-600">It has expired or the family stopped sharing it. Ask them for a new link.</p>
        </div>
      </Shell>
    );
  }

  const { visit, member, files, expiresAt } = shared;
  const age = ageFrom(member.birthDate);
  const notes = NOTE_FIELDS.filter((f) => visit.notes?.[f.id]?.trim());
  const fileUrl = (id: string) => `/s/${token}/files/${id}`;
  const facts: [string, string][] = [
    ['Blood group', member.bloodGroup],
    ['Health conditions', member.conditions],
    ['Regular medicines', member.medicines],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <Shell>
      <section className="card">
        <p className="text-sm font-medium text-teal-700">
          {member.name}
          {age ? ` · ${age}` : ''}
        </p>
        <h1 className="text-xl font-semibold">{visit.doctor || 'Doctor visit'}</h1>
        <p className="text-sm text-slate-500">
          {[formatDateTime(visit.dateTime), visit.clinic].filter(Boolean).join(' · ')}
        </p>
        {visit.reason && <p className="mt-3 whitespace-pre-line">{visit.reason}</p>}
        {member.allergies && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Allergies: {member.allergies}
          </p>
        )}
        {facts.length > 0 && (
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="whitespace-pre-line text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {(notes.length > 0 || visit.followUpDate) && (
        <section className="card">
          <h2 className="text-base font-semibold">Visit notes</h2>
          <dl className="mt-3 space-y-3">
            {notes.map((field) => (
              <div key={field.id}>
                <dt className="text-sm font-semibold text-slate-700">{field.label}</dt>
                <dd className="whitespace-pre-line">{visit.notes[field.id]}</dd>
              </div>
            ))}
            {visit.followUpDate && (
              <div>
                <dt className="text-sm font-semibold text-slate-700">Follow-up date</dt>
                <dd>{formatDate(visit.followUpDate)}</dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {visit.checklist.length > 0 && (
        <section className="card">
          <h2 className="text-base font-semibold">
            Checklist · {visit.checklist.filter((i) => i.done).length} of {visit.checklist.length} done
          </h2>
          {CHECKLIST_KINDS.map((group) => {
            const items = visit.checklist.filter((i) => i.kind === group.id);
            if (!items.length) return null;
            return (
              <div key={group.id} className="mt-3">
                <h3 className="text-sm font-semibold text-slate-700">{group.label}</h3>
                <ul className="mt-1 space-y-1.5">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${
                          item.done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300'
                        }`}
                        aria-label={item.done ? 'Done' : 'Not done'}
                      >
                        {item.done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                      <span>
                        {item.text}
                        {item.answer && <span className="block text-sm text-slate-600">Answer: {item.answer}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      {files.length > 0 && (
        <section className="card">
          <h2 className="text-base font-semibold">Papers and recordings</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {files.map((file) => {
              const category = fileCategory(file.contentType);
              return (
                <li key={file.id} className="rounded-xl border border-slate-200 p-3">
                  <a href={fileUrl(file.id)} target="_blank" rel="noopener" className="flex items-center gap-3">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-500">
                      {category === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileUrl(file.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : category === 'audio' ? (
                        <FileAudio className="h-6 w-6" aria-hidden="true" />
                      ) : category === 'pdf' ? (
                        <FileText className="h-6 w-6" aria-hidden="true" />
                      ) : (
                        <Paperclip className="h-6 w-6" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium underline-offset-2 hover:underline">{file.title}</span>
                      <span className="text-sm text-slate-500">
                        {kindLabel(file.kind)} · {formatDate(file.date)}
                      </span>
                    </span>
                  </a>
                  {category === 'audio' && (
                    <audio controls preload="none" src={fileUrl(file.id)} className="mt-2 w-full" />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="text-center text-xs text-slate-500">
        Shared from VisitBuddy. This link works until {formatDate(expiresAt)}.
      </p>
    </Shell>
  );
}
