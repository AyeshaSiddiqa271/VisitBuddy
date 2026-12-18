'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ImageOff, LoaderCircle, Trash2 } from 'lucide-react';
import { api } from '@/lib/client/api';
import { MEMBER_COLORS, colorOf } from '@/lib/colors';
import { RELATIONS, type Member } from '@/lib/types';

type Values = Pick<
  Member,
  'name' | 'relation' | 'birthDate' | 'bloodGroup' | 'allergies' | 'conditions' | 'medicines' | 'notes'
> & { emergencyContacts: string; color: string };

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** Add a family member, or edit one (with delete). */
export function MemberForm({ member, onDone }: { member?: Member; onDone?: () => void }) {
  const router = useRouter();
  const [values, setValues] = useState<Values>({
    name: member?.name ?? '',
    relation: member?.relation ?? 'Son',
    birthDate: member?.birthDate ?? '',
    bloodGroup: member?.bloodGroup ?? '',
    allergies: member?.allergies ?? '',
    conditions: member?.conditions ?? '',
    medicines: member?.medicines ?? '',
    emergencyContacts: member?.emergencyContacts ?? '',
    notes: member?.notes ?? '',
    // New people get a free colour from the server unless one is picked here.
    color: member ? colorOf(member).id : '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (member) {
        await api(`/api/members/${member.id}`, 'PATCH', values);
        router.refresh();
        onDone?.();
        setBusy(false);
      } else {
        const { color, ...rest } = values;
        const created = await api<Member>('/api/members', 'POST', color ? values : rest);
        router.push(`/members/${created.id}`);
        router.refresh(); // the side panel lives in the shared layout: reload it so the new person shows
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
      setBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!member?.photo || !window.confirm('Remove this photo?')) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/members/${member.id}/photo`, 'DELETE');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the photo.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!member || !window.confirm(`Remove ${member.name} from the family list?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/members/${member.id}`, 'DELETE');
      router.push('/');
      router.refresh(); // drop the person from the side panel too
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="m-name" className="label">
            Name *
          </label>
          <input
            id="m-name"
            className="input"
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={80}
            required
            autoFocus={!member}
          />
        </div>
        <div>
          <label htmlFor="m-relation" className="label">
            Who is this?
          </label>
          <select
            id="m-relation"
            className="input"
            value={values.relation}
            onChange={(e) => set('relation', e.target.value as Values['relation'])}
          >
            {RELATIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="m-birth" className="label">
            Birth date
          </label>
          <input
            id="m-birth"
            type="date"
            className="input"
            value={values.birthDate}
            onChange={(e) => set('birthDate', e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="m-blood" className="label">
            Blood group
          </label>
          <select
            id="m-blood"
            className="input"
            value={values.bloodGroup}
            onChange={(e) => set('bloodGroup', e.target.value)}
          >
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g || 'Not known'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="m-allergies" className="label">
          Allergies
        </label>
        <input
          id="m-allergies"
          className="input"
          placeholder="e.g. Penicillin, peanuts"
          value={values.allergies}
          onChange={(e) => set('allergies', e.target.value)}
          maxLength={500}
        />
      </div>
      <div>
        <label htmlFor="m-conditions" className="label">
          Health conditions
        </label>
        <input
          id="m-conditions"
          className="input"
          placeholder="e.g. Asthma"
          value={values.conditions}
          onChange={(e) => set('conditions', e.target.value)}
          maxLength={500}
        />
      </div>
      <div>
        <label htmlFor="m-medicines" className="label">
          Regular medicines
        </label>
        <textarea
          id="m-medicines"
          className="input"
          rows={2}
          placeholder="e.g. Inhaler, 2 puffs when needed"
          value={values.medicines}
          onChange={(e) => set('medicines', e.target.value)}
          maxLength={1000}
        />
      </div>
      <div>
        <label htmlFor="m-contacts" className="label">
          Emergency contacts
        </label>
        <input
          id="m-contacts"
          className="input"
          placeholder="e.g. Mum: +966 5x xxx xxxx, Dad: +966 5x xxx xxxx"
          value={values.emergencyContacts}
          onChange={(e) => set('emergencyContacts', e.target.value)}
          maxLength={300}
        />
      </div>
      <fieldset>
        <legend className="label">Colour</legend>
        <div className="flex flex-wrap gap-2.5">
          {MEMBER_COLORS.map((c) => (
            <label key={c.id} className="cursor-pointer" title={c.label}>
              <input
                type="radio"
                name="m-color"
                value={c.id}
                checked={values.color === c.id}
                onChange={() => set('color', c.id)}
                className="peer sr-only"
                aria-label={c.label}
              />
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full ${c.solid} text-white ring-offset-2 transition peer-checked:ring-2 peer-checked:ring-slate-800 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600`}
              >
                {values.color === c.id && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">Used for this person’s photo circle and visits.</p>
      </fieldset>

      <div>
        <label htmlFor="m-notes" className="label">
          Other notes
        </label>
        <textarea
          id="m-notes"
          className="input"
          rows={2}
          placeholder="e.g. Insurance number, usual pediatrician"
          value={values.notes}
          onChange={(e) => set('notes', e.target.value)}
          maxLength={2000}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy || !values.name.trim()}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {member ? 'Save changes' : 'Add to family'}
        </button>
        {member && onDone && (
          <button type="button" className="btn btn-secondary" onClick={onDone} disabled={busy}>
            Cancel
          </button>
        )}
        {member?.photo && (
          <button type="button" className="btn btn-secondary" onClick={removePhoto} disabled={busy}>
            <ImageOff className="h-4 w-4" aria-hidden="true" />
            Remove photo
          </button>
        )}
        {member && (
          <button type="button" className="btn btn-danger ml-auto" onClick={remove} disabled={busy}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </button>
        )}
      </div>
    </form>
  );
}
