'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { CHECKLIST_KINDS, type ChecklistItem, type ChecklistKind, type Visit } from '@/lib/types';

/**
 * The visit checklist: tick items at the clinic, write the doctor's answer
 * under each question, add or remove items. Every tap saves on its own.
 */
export function ChecklistPanel({ visitId, items: serverItems }: { visitId: string; items: ChecklistItem[] }) {
  const [items, setItems] = useState(serverItems);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [inputs, setInputs] = useState<Record<ChecklistKind, string>>({ ask: '', tell: '', bring: '' });
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(0);

  // Take in changes made on another phone, unless a save of ours is in flight.
  useEffect(() => {
    if (pending.current === 0) setItems(serverItems);
  }, [serverItems]);

  const send = async (body: Record<string, unknown>, rollback?: () => void) => {
    pending.current += 1;
    setError(null);
    try {
      const visit = await api<Visit>(`/api/visits/${visitId}`, 'PATCH', body);
      if (pending.current === 1) setItems(visit.checklist);
      return true;
    } catch (err) {
      rollback?.();
      setError(err instanceof Error ? err.message : 'Could not save.');
      return false;
    } finally {
      pending.current -= 1;
    }
  };

  const toggle = (item: ChecklistItem) => {
    const done = !item.done;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, done } : i)));
    void send({ op: 'toggle', itemId: item.id, done }, () =>
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, done: !done } : i)))
    );
  };

  const saveAnswer = async (item: ChecklistItem) => {
    const answer = answers[item.id];
    if (answer === undefined || answer.trim() === item.answer) return;
    if (await send({ op: 'answer', itemId: item.id, answer })) {
      setAnswers((a) => {
        const next = { ...a };
        delete next[item.id];
        return next;
      });
    }
  };

  const add = async (kind: ChecklistKind) => {
    const text = inputs[kind].trim();
    if (!text) return;
    setInputs((v) => ({ ...v, [kind]: '' }));
    if (!(await send({ op: 'addItem', kind, text }))) setInputs((v) => ({ ...v, [kind]: text }));
  };

  const remove = (item: ChecklistItem) => {
    if (!window.confirm(`Remove “${item.text}” from the checklist?`)) return;
    const before = items;
    setItems((list) => list.filter((i) => i.id !== item.id));
    void send({ op: 'removeItem', itemId: item.id }, () => setItems(before));
  };

  const total = items.length;
  const done = items.filter((i) => i.done).length;

  return (
    <section className="card" aria-labelledby="checklist-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="checklist-title" className="text-base font-semibold">
          Checklist
        </h2>
        {total > 0 && (
          <span className="text-sm font-medium text-slate-500">
            {done} of {total} done
          </span>
        )}
      </div>
      {total > 0 && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div
            className="h-full rounded-full bg-teal-600 transition-all"
            style={{ width: `${Math.round((done / total) * 100)}%` }}
          />
        </div>
      )}

      <div className="mt-4 space-y-6">
        {CHECKLIST_KINDS.map((group) => {
          const groupItems = items.filter((i) => i.kind === group.id);
          return (
            <div key={group.id}>
              <h3 className="text-sm font-semibold text-slate-800">{group.label}</h3>
              <ul className="mt-2 space-y-2">
                {groupItems.map((item) => (
                  <li key={item.id} className="rounded-xl border border-slate-200 p-2">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.done}
                        onClick={() => toggle(item)}
                        className="flex min-h-10 flex-1 items-start gap-3 rounded-lg p-1 text-left"
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                            item.done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {item.done && <Check className="h-4 w-4" aria-hidden="true" />}
                        </span>
                        <span
                          className={`whitespace-pre-line ${item.done ? 'text-slate-400 line-through' : 'text-slate-800'}`}
                        >
                          {item.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        className="flex h-10 w-8 items-center justify-center text-slate-300 hover:text-red-700"
                        aria-label={`Remove “${item.text}”`}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    {item.kind === 'ask' && (
                      <textarea
                        className="input mt-1 min-h-10 py-1.5 text-sm"
                        rows={1}
                        placeholder="Doctor’s answer"
                        aria-label={`Doctor’s answer to “${item.text}”`}
                        value={answers[item.id] ?? item.answer}
                        onChange={(e) => setAnswers((a) => ({ ...a, [item.id]: e.target.value }))}
                        onBlur={() => void saveAnswer(item)}
                        maxLength={1000}
                      />
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <input
                  className="input min-h-10 py-1.5 text-sm"
                  placeholder={`Add: ${group.placeholder.replace(/^e\.g\. /, '')}`}
                  aria-label={`Add to “${group.label}”`}
                  value={inputs[group.id]}
                  maxLength={300}
                  onChange={(e) => setInputs((v) => ({ ...v, [group.id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void add(group.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary min-h-10 shrink-0 px-3"
                  onClick={() => void add(group.id)}
                  aria-label={`Add to “${group.label}”`}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
