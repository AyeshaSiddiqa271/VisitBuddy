'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Plus, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { CHECKLIST_KINDS, type ChecklistKind, type Visit } from '@/lib/types';

interface MemberOption {
  id: string;
  name: string;
}

interface Draft {
  key: string;
  kind: ChecklistKind;
  text: string;
}

const emptyInputs = (): Record<ChecklistKind, string> => ({ ask: '', tell: '', bring: '' });

/** The next full hour on this device, as YYYY-MM-DDTHH:mm. */
function nextHour(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

/**
 * New visit (details + checklist), or editing an existing visit's details.
 * The checklist of an existing visit is edited on the visit page itself.
 */
export function VisitForm({
  members,
  defaultMemberId,
  visit,
  onDone,
}: {
  members: MemberOption[];
  defaultMemberId?: string;
  visit?: Visit;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(
    visit?.memberId ?? (members.some((m) => m.id === defaultMemberId) ? defaultMemberId! : members[0]?.id ?? '')
  );
  const [doctor, setDoctor] = useState(visit?.doctor ?? '');
  const [clinic, setClinic] = useState(visit?.clinic ?? '');
  const [dateTime, setDateTime] = useState(visit?.dateTime ?? '');
  const [reason, setReason] = useState(visit?.reason ?? '');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [inputs, setInputs] = useState(emptyInputs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filled in on the device, so the default uses the family's own clock.
  useEffect(() => {
    if (!visit) setDateTime((current) => current || nextHour());
  }, [visit]);

  const addDraft = (kind: ChecklistKind) => {
    const text = inputs[kind].trim();
    if (!text) return;
    setDrafts((list) => [...list, { key: crypto.randomUUID(), kind, text }]);
    setInputs((v) => ({ ...v, [kind]: '' }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const details = { memberId, doctor, clinic, dateTime, reason };
    try {
      if (visit) {
        await api(`/api/visits/${visit.id}`, 'PATCH', { op: 'details', ...details });
        router.refresh();
        onDone?.();
        setBusy(false);
      } else {
        // Text still typed in a box counts as an item too.
        const pending = CHECKLIST_KINDS.filter((k) => inputs[k.id].trim()).map((k) => ({
          kind: k.id,
          text: inputs[k.id].trim(),
        }));
        const checklist = [...drafts.map(({ kind, text }) => ({ kind, text })), ...pending];
        const created = await api<Visit>('/api/visits', 'POST', { ...details, checklist });
        router.push(`/visits/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <section className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="v-member" className="label">
              Who is seeing the doctor? *
            </label>
            <select
              id="v-member"
              className="input"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="v-date" className="label">
              Date and time *
            </label>
            <input
              id="v-date"
              type="datetime-local"
              className="input"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="v-doctor" className="label">
              Doctor
            </label>
            <input
              id="v-doctor"
              className="input"
              placeholder="e.g. Dr. Sara Ahmed (pediatrician)"
              value={doctor}
              onChange={(e) => setDoctor(e.target.value)}
              maxLength={120}
            />
          </div>
          <div>
            <label htmlFor="v-clinic" className="label">
              Clinic or hospital
            </label>
            <input
              id="v-clinic"
              className="input"
              value={clinic}
              onChange={(e) => setClinic(e.target.value)}
              maxLength={160}
            />
          </div>
        </div>
        <div>
          <label htmlFor="v-reason" className="label">
            Why are you going?
          </label>
          <textarea
            id="v-reason"
            className="input"
            rows={2}
            placeholder="e.g. Fever and cough for 3 days"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
          />
        </div>
      </section>

      {!visit && (
        <section className="card">
          <h2 className="text-base font-semibold">Checklist for the visit</h2>
          <p className="text-sm text-slate-500">
            Write everything here instead of a long message. Whoever goes ticks it off at the clinic.
          </p>
          <div className="mt-4 space-y-5">
            {CHECKLIST_KINDS.map((group) => {
              const items = drafts.filter((d) => d.kind === group.id);
              return (
                <div key={group.id}>
                  <h3 className="text-sm font-semibold text-slate-800">{group.label}</h3>
                  {items.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {items.map((item) => (
                        <li
                          key={item.key}
                          className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"
                        >
                          <span className="flex-1 whitespace-pre-line">{item.text}</span>
                          <button
                            type="button"
                            onClick={() => setDrafts((list) => list.filter((d) => d.key !== item.key))}
                            className="text-slate-400 hover:text-red-700"
                            aria-label={`Remove “${item.text}”`}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex gap-2">
                    <input
                      className="input"
                      placeholder={group.placeholder}
                      value={inputs[group.id]}
                      aria-label={`Add to “${group.label}”`}
                      maxLength={300}
                      onChange={(e) => setInputs((v) => ({ ...v, [group.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addDraft(group.id);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary shrink-0 px-3"
                      onClick={() => addDraft(group.id)}
                      aria-label={`Add to “${group.label}”`}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-primary min-h-12 px-6" disabled={busy || !memberId || !dateTime}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {visit ? 'Save changes' : 'Create visit'}
        </button>
        {visit && onDone && (
          <button type="button" className="btn btn-secondary min-h-12" onClick={onDone} disabled={busy}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
