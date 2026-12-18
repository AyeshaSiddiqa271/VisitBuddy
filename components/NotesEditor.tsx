'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleCheck, LoaderCircle } from 'lucide-react';
import { api } from '@/lib/client/api';
import { NOTE_FIELDS, type NoteField, type VisitNotes } from '@/lib/types';

type Key = NoteField | 'followUpDate';
type Values = VisitNotes & { followUpDate: string };
type Status = 'idle' | 'saving' | 'saved' | 'error';

const SAVE_DELAY_MS = 1200;

/** What the doctor said, typed during or right after the visit. Saves by itself. */
export function NotesEditor({
  visitId,
  notes,
  followUpDate,
}: {
  visitId: string;
  notes: VisitNotes;
  followUpDate: string;
}) {
  const [values, setValues] = useState<Values>({ ...notes, followUpDate });
  const [status, setStatus] = useState<Status>('idle');
  const dirty = useRef(new Set<Key>());
  const latest = useRef(values);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);

  latest.current = values;

  // Take in notes written on another phone, for the boxes not being edited here.
  useEffect(() => {
    setValues((current) => {
      const next = { ...current };
      for (const key of Object.keys(next) as Key[]) {
        if (dirty.current.has(key)) continue;
        next[key] = key === 'followUpDate' ? followUpDate : notes[key];
      }
      return next;
    });
  }, [notes, followUpDate]);

  const save = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (saving.current || dirty.current.size === 0) return;
    saving.current = true;
    setStatus('saving');
    const keys = [...dirty.current];
    const sent = { ...latest.current };
    const body: Record<string, unknown> = { op: 'notes', notes: {} };
    for (const key of keys) {
      if (key === 'followUpDate') body.followUpDate = sent.followUpDate;
      else (body.notes as Record<string, string>)[key] = sent[key];
    }
    try {
      await api(`/api/visits/${visitId}`, 'PATCH', body);
      // Keys typed into again while saving stay dirty for the next save.
      for (const key of keys) {
        if (latest.current[key] === sent[key]) dirty.current.delete(key);
      }
      setStatus(dirty.current.size ? 'idle' : 'saved');
    } catch {
      setStatus('error');
    } finally {
      saving.current = false;
      if (dirty.current.size) timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
    }
  }, [visitId]);

  const change = (key: Key, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    dirty.current.add(key);
    setStatus('idle');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
  };

  // Warn before leaving with unsaved typing.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current.size) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <section className="card" aria-labelledby="notes-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="notes-title" className="text-base font-semibold">
          Visit notes
        </h2>
        <span className="text-sm" aria-live="polite">
          {status === 'saving' && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Saving…
            </span>
          )}
          {status === 'saved' && (
            <span className="inline-flex items-center gap-1 text-teal-700">
              <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> Saved
            </span>
          )}
          {status === 'error' && (
            <button type="button" className="font-medium text-red-700 underline" onClick={() => void save()}>
              Not saved. Retry
            </button>
          )}
        </span>
      </div>
      <p className="text-sm text-slate-500">Short words are fine. Everyone in the family sees these notes.</p>

      <div className="mt-4 space-y-4">
        {NOTE_FIELDS.map((field) => (
          <div key={field.id}>
            <label htmlFor={`n-${field.id}`} className="label">
              {field.label}
            </label>
            <textarea
              id={`n-${field.id}`}
              className="input"
              rows={field.rows}
              placeholder={field.placeholder}
              value={values[field.id]}
              onChange={(e) => change(field.id, e.target.value)}
              onBlur={() => void save()}
              maxLength={5000}
            />
          </div>
        ))}
        <div className="sm:w-1/2">
          <label htmlFor="n-followUpDate" className="label">
            Follow-up date
          </label>
          <input
            id="n-followUpDate"
            type="date"
            className="input"
            value={values.followUpDate}
            onChange={(e) => change('followUpDate', e.target.value)}
            onBlur={() => void save()}
          />
        </div>
      </div>
    </section>
  );
}
