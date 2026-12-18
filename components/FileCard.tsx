'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileAudio, FileText, LoaderCircle, Paperclip, Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/client/api';
import { fileCategory, fileSize, formatDate, kindLabel } from '@/lib/format';
import { FILE_KINDS, type FileKind, type RecordFile } from '@/lib/types';

interface MemberOption {
  id: string;
  name: string;
}

/** Change a saved paper's details (title, type, date, person, keywords…). */
function FileEditForm({
  file,
  members,
  onDone,
}: {
  file: RecordFile;
  members?: MemberOption[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [values, setValues] = useState({
    title: file.title,
    kind: file.kind,
    date: file.date,
    memberId: file.memberId,
    doctor: file.doctor,
    hospital: file.hospital,
    tags: file.tags,
    notes: file.notes,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof values, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const id = (name: string) => `f-${file.id}-${name}`;
  // A paper saved in a visit follows the visit's person.
  const canMove = !file.visitId && members && members.length > 1;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { memberId, ...rest } = values;
      await api(`/api/files/${file.id}`, 'PATCH', canMove ? { ...rest, memberId } : rest);
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-3 space-y-3 border-t border-slate-100 pt-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id('title')} className="label">
            Title
          </label>
          <input
            id={id('title')}
            className="input"
            value={values.title}
            onChange={(e) => set('title', e.target.value)}
            maxLength={120}
            required
          />
        </div>
        <div>
          <label htmlFor={id('kind')} className="label">
            Type
          </label>
          <select id={id('kind')} className="input" value={values.kind} onChange={(e) => set('kind', e.target.value as FileKind)}>
            {FILE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={id('date')} className="label">
            Date
          </label>
          <input id={id('date')} type="date" className="input" value={values.date} onChange={(e) => set('date', e.target.value)} />
        </div>
        {canMove && (
          <div>
            <label htmlFor={id('member')} className="label">
              Whose paper
            </label>
            <select id={id('member')} className="input" value={values.memberId} onChange={(e) => set('memberId', e.target.value)}>
              {members!.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor={id('doctor')} className="label">
            Doctor
          </label>
          <input id={id('doctor')} className="input" value={values.doctor} onChange={(e) => set('doctor', e.target.value)} maxLength={120} />
        </div>
        <div>
          <label htmlFor={id('hospital')} className="label">
            Clinic, hospital or lab
          </label>
          <input
            id={id('hospital')}
            className="input"
            value={values.hospital}
            onChange={(e) => set('hospital', e.target.value)}
            maxLength={160}
          />
        </div>
      </div>
      <div>
        <label htmlFor={id('tags')} className="label">
          Keywords for search
        </label>
        <input id={id('tags')} className="input" value={values.tags} onChange={(e) => set('tags', e.target.value)} maxLength={300} />
      </div>
      <div>
        <label htmlFor={id('notes')} className="label">
          Notes
        </label>
        <textarea id={id('notes')} className="input" rows={2} value={values.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy || !values.title.trim()}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDone} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One stored paper, photo or recording: preview, open, edit, delete. */
export function FileCard({
  file,
  memberName,
  members,
}: {
  file: RecordFile;
  memberName?: string;
  /** Lets the edit form move a paper (not saved in a visit) to another person. */
  members?: MemberOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const category = fileCategory(file.contentType);
  const src = `/api/files/${file.id}`;

  const remove = async () => {
    if (!window.confirm(`Delete “${file.title}”? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/files/${file.id}`, 'DELETE');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
      setBusy(false);
    }
  };

  const details = [kindLabel(file.kind), formatDate(file.date), memberName, file.doctor, file.hospital]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="card p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <a
          href={src}
          target="_blank"
          rel="noopener"
          className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-500"
          aria-label={`Open ${file.title}`}
        >
          {category === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : category === 'audio' ? (
            <FileAudio className="h-7 w-7" aria-hidden="true" />
          ) : category === 'pdf' ? (
            <FileText className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Paperclip className="h-7 w-7" aria-hidden="true" />
          )}
        </a>
        <div className="min-w-0 flex-1">
          <a href={src} target="_blank" rel="noopener" className="block truncate font-semibold hover:underline">
            {file.title}
          </a>
          <p className="text-sm text-slate-500">{details}</p>
          {(file.tags || file.notes) && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-600">
              {[file.tags, file.notes].filter(Boolean).join(' — ')}
            </p>
          )}
          <p className="text-xs text-slate-400">{fileSize(file.size)}</p>
        </div>
        <div className="flex shrink-0 flex-col">
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            disabled={busy}
            className="btn btn-ghost h-10 min-h-10 w-10 p-0 text-slate-400 hover:text-teal-700"
            aria-label={`Edit details of ${file.title}`}
            aria-expanded={editing}
            title="Edit details"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="btn btn-ghost h-10 min-h-10 w-10 p-0 text-slate-400 hover:text-red-700"
            aria-label={`Delete ${file.title}`}
            title="Delete"
          >
            {busy ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {category === 'audio' && !editing && (
        <audio controls preload="none" src={src} className="mt-3 w-full">
          <a href={src}>Download the recording</a>
        </audio>
      )}
      {editing && <FileEditForm file={file} members={members} onDone={() => setEditing(false)} />}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
