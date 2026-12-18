'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  Check,
  ClipboardList,
  FileText,
  HelpCircle,
  MapPin,
  Pill,
  Stethoscope,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '@/lib/client/api';
import type { SmartNote } from '@/lib/types';
import { ChatPanel } from './ChatPanel';
import { ListenButton } from './ListenButton';
import { CATEGORY, ProblemIcon, SEVERITY } from './problem';

function spokenSummary(note: SmartNote, memberName: string | null): string {
  const r = note.result;
  const who = r.patient.name || memberName;
  return [
    r.title + '.',
    who && `About ${who}.`,
    r.summary,
    r.problems.length ? `Problems: ${r.problems.map((p) => p.title).join(', ')}.` : '',
    r.medicines.length ? `Medicines: ${r.medicines.map((m) => [m.name, m.dose, m.instructions].filter(Boolean).join(' ')).join('. ')}.` : '',
    r.actionItems.length ? `To do: ${r.actionItems.map((a) => a.text).join('. ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function Section({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
        <Icon className="h-5 w-5 text-teal-700" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** One organized note as a dashboard: person, problems, medicines, notes, to-dos, questions. */
export function SmartNoteView({ note, memberName, aiReady }: { note: SmartNote; memberName: string | null; aiReady: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState(note.result.actionItems);
  const [error, setError] = useState<string | null>(null);
  const r = note.result;
  const patient = Object.entries({
    Name: r.patient.name || memberName || '',
    Age: r.patient.age,
    Gender: r.patient.gender,
    Contact: r.patient.contact,
    'Visit date': r.patient.visitDate,
  }).filter(([, v]) => v);

  const toggle = async (index: number) => {
    const done = !items[index].done;
    setItems((list) => list.map((x, i) => (i === index ? { ...x, done } : x)));
    try {
      await api(`/api/smart/${note.id}`, 'PATCH', { actionIndex: index, done });
    } catch (err) {
      setItems((list) => list.map((x, i) => (i === index ? { ...x, done: !done } : x)));
      setError(err instanceof Error ? err.message : 'Could not save that.');
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this note?')) return;
    try {
      await api(`/api/smart/${note.id}`, 'DELETE');
      router.push('/smart');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  return (
    <div className="space-y-4">
      <section className="card bg-linear-to-br from-white to-teal-50/60">
        <p className="text-xs font-semibold text-slate-500">
          Organized {new Date(note.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{r.title}</h1>
        {r.summary && <p className="mt-2 leading-relaxed text-slate-700">{r.summary}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <ListenButton text={spokenSummary(note, memberName)} aiReady={aiReady} label="Listen to summary" />
          <button type="button" onClick={remove} className="btn btn-danger">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>

      {(patient.length > 0 || r.patient.doctor || r.patient.place) && (
        <Section icon={User} title="Patient">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {patient.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-bold text-slate-400">{label}</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{value}</dd>
              </div>
            ))}
            {r.patient.doctor && (
              <div>
                <dt className="flex items-center gap-1 text-xs font-bold text-slate-400">
                  <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" /> Doctor
                </dt>
                <dd className="mt-0.5 font-medium text-slate-800">{r.patient.doctor}</dd>
              </div>
            )}
            {r.patient.place && (
              <div>
                <dt className="flex items-center gap-1 text-xs font-bold text-slate-400">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Place
                </dt>
                <dd className="mt-0.5 font-medium text-slate-800">{r.patient.place}</dd>
              </div>
            )}
          </dl>
        </Section>
      )}

      {r.problems.length > 0 && (
        <section aria-labelledby="problems-h">
          <h2 id="problems-h" className="mb-3 px-1 text-base font-bold">
            Problems and symptoms
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {r.problems.map((p, i) => (
              <li key={i} className="card flex gap-3 p-3 sm:p-4">
                <ProblemIcon category={p.category} />
                <span className="min-w-0">
                  <span className="block font-bold leading-snug">{p.title}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    <span className={`chip ${SEVERITY[p.severity].chip}`}>{SEVERITY[p.severity].label}</span>
                    <span className="chip">{CATEGORY[p.category].label}</span>
                  </span>
                  {p.detail && <span className="mt-1.5 block text-sm text-slate-600">{p.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.medicines.length > 0 && (
        <Section icon={Pill} title="Medicines">
          <ul className="divide-y divide-stone-100">
            {r.medicines.map((m, i) => (
              <li key={i} className="py-2 first:pt-0 last:pb-0">
                <p className="font-semibold">
                  {m.name} {m.dose && <span className="font-normal text-slate-500">· {m.dose}</span>}
                </p>
                {m.instructions && <p className="text-sm text-slate-600">{m.instructions}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {r.notes.length > 0 && (
        <Section icon={FileText} title="Notes">
          <dl className="space-y-3">
            {r.notes.map((n, i) => (
              <div key={i}>
                {n.heading && <dt className="text-xs font-bold text-slate-400">{n.heading}</dt>}
                <dd className="whitespace-pre-line text-slate-800">{n.text}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {items.length > 0 && (
        <Section icon={ClipboardList} title="To do next">
          <ul className="space-y-1">
            {items.map((a, i) => (
              <li key={i}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-1 py-2 hover:bg-stone-50">
                  <input type="checkbox" checked={a.done} onChange={() => toggle(i)} className="peer sr-only" />
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 border-slate-300 text-transparent transition peer-checked:border-teal-600 peer-checked:bg-teal-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-2">
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className={a.done ? 'text-slate-400 line-through' : ''}>
                    {a.text}
                    {a.due && (
                      <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-coral-600">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        {a.due}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {r.questions.length > 0 && (
        <Section icon={HelpCircle} title="Still to ask the doctor">
          <ul className="list-disc space-y-1 pl-5 text-slate-800">
            {r.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Section>
      )}

      <div>
        <h2 className="mb-3 px-1 text-base font-bold">Ask about this note</h2>
        <ChatPanel
          noteId={note.id}
          aiReady={aiReady}
          height="h-72"
          suggestions={['What are the main problems?', 'Which medicines and when?', 'What should I do next?']}
        />
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold text-slate-700">Your original text</summary>
        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{note.sourceText}</p>
      </details>
    </div>
  );
}
