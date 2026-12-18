'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, CircleCheck, LoaderCircle, Paperclip, X } from 'lucide-react';
import { uploadRecord } from '@/lib/client/api';
import { CameraScanner } from './CameraScanner';
import { kindLabel, todayLocal } from '@/lib/format';
import { FILE_KINDS, type FileKind } from '@/lib/types';

const ACCEPT_ANY = 'image/*,application/pdf,audio/*,.m4a,.mp3,.wav,.webm,.ogg,.aac,.amr,.3gp';

interface MemberOption {
  id: string;
  name: string;
}

interface VisitLink {
  id: string;
  memberId: string;
  date: string;
  doctor: string;
  clinic: string;
}

interface Job {
  key: string;
  name: string;
  progress: number;
  state: 'uploading' | 'done' | 'failed';
  error?: string;
}

function FilePickers({
  onFiles,
  disabled,
  big,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  big?: boolean;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  // No camera access in the app (old phone, blocked, laptop without camera): use the phone's own camera picker.
  const fallback = useCallback(() => {
    setScanning(false);
    camera.current?.click();
  }, []);
  const take = (input: HTMLInputElement | null) => {
    const files = Array.from(input?.files ?? []);
    if (input) input.value = '';
    if (files.length) onFiles(files);
  };
  const size = big ? 'min-h-14 text-base' : '';
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        className={`btn btn-secondary ${size}`}
        disabled={disabled}
        onClick={() => setScanning(true)}
      >
        <Camera className="h-4 w-4" aria-hidden="true" />
        Scan with camera
      </button>
      <button
        type="button"
        className={`btn btn-secondary ${size}`}
        disabled={disabled}
        onClick={() => picker.current?.click()}
      >
        <Paperclip className="h-4 w-4" aria-hidden="true" />
        Choose files
      </button>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => take(e.currentTarget)}
      />
      <input
        ref={picker}
        type="file"
        accept={ACCEPT_ANY}
        multiple
        className="hidden"
        onChange={(e) => take(e.currentTarget)}
      />
      {scanning && (
        <CameraScanner
          onClose={() => setScanning(false)}
          onUnavailable={fallback}
          onDone={(files) => {
            setScanning(false);
            onFiles(files);
          }}
        />
      )}
    </div>
  );
}

function JobList({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return null;
  return (
    <ul className="mt-3 space-y-1.5" aria-live="polite">
      {jobs.map((job) => (
        <li key={job.key} className="flex items-center gap-2 text-sm">
          {job.state === 'uploading' && (
            <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-slate-500" aria-hidden="true" />
          )}
          {job.state === 'done' && <CircleCheck className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />}
          {job.state === 'failed' && <X className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />}
          <span className="min-w-0 flex-1 truncate">{job.name}</span>
          <span className={job.state === 'failed' ? 'text-red-700' : 'text-slate-500'}>
            {job.state === 'failed' ? job.error : job.state === 'done' ? 'Saved' : `${job.progress}%`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function useUploads() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const update = (key: string, patch: Partial<Job>) =>
    setJobs((list) => list.map((j) => (j.key === key ? { ...j, ...patch } : j)));

  /** Uploads one after another (phones on clinic Wi-Fi do better that way). Returns how many failed. */
  const run = async (files: File[], details: (file: File, index: number) => Parameters<typeof uploadRecord>[2]) => {
    const batch = files.map((f) => ({ key: crypto.randomUUID(), name: f.name, progress: 0, state: 'uploading' as const }));
    setJobs((list) => [...batch, ...list]);
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      const { key } = batch[i];
      try {
        await uploadRecord(files[i], files[i].name, details(files[i], i), (p) => update(key, { progress: p }));
        update(key, { state: 'done', progress: 100 });
      } catch (err) {
        failed += 1;
        update(key, { state: 'failed', error: err instanceof Error ? err.message : 'Failed' });
      }
    }
    return failed;
  };

  return { jobs, run, busy: jobs.some((j) => j.state === 'uploading') };
}

/** Inside a visit: pick the type, then snap or choose. Saves right away. */
export function QuickUpload({ visit }: { visit: VisitLink }) {
  const router = useRouter();
  const [kind, setKind] = useState<FileKind>('prescription');
  const { jobs, run, busy } = useUploads();

  const onFiles = async (files: File[]) => {
    const isAudio = (f: File) => f.type.startsWith('audio/') || /\.(m4a|mp3|wav|ogg|aac|amr|3gp)$/i.test(f.name);
    await run(files, (file, i) => {
      const fileKind = isAudio(file) ? 'audio' : kind;
      return {
        memberId: visit.memberId,
        visitId: visit.id,
        kind: fileKind,
        title: files.length > 1 ? `${kindLabel(fileKind)} (${i + 1} of ${files.length})` : kindLabel(fileKind),
        date: visit.date,
        doctor: visit.doctor,
        hospital: visit.clinic,
      };
    });
    router.refresh();
  };

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <h3 className="text-sm font-semibold">Save papers from this visit</h3>
      <label htmlFor="quick-kind" className="sr-only">
        Type of paper
      </label>
      <select
        id="quick-kind"
        className="input mt-2"
        value={kind}
        onChange={(e) => setKind(e.target.value as FileKind)}
      >
        {FILE_KINDS.map((k) => (
          <option key={k.id} value={k.id}>
            {k.label}
          </option>
        ))}
      </select>
      <div className="mt-2">
        <FilePickers onFiles={(f) => void onFiles(f)} disabled={busy} />
      </div>
      <JobList jobs={jobs} />
    </div>
  );
}

/** The Upload page: describe the paper once, then add one or more files. */
export function UploadForm({
  members,
  defaultMemberId,
}: {
  members: MemberOption[];
  defaultMemberId?: string;
}) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(
    members.some((m) => m.id === defaultMemberId) ? defaultMemberId! : members[0]?.id ?? ''
  );
  const [kind, setKind] = useState<FileKind>('prescription');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => todayLocal());
  const [doctor, setDoctor] = useState('');
  const [hospital, setHospital] = useState('');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const { jobs, run, busy } = useUploads();
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!files.length || busy) return;
    setError(null);
    const baseTitle = title.trim() || kindLabel(kind);
    const failed = await run(files, (file, i) => ({
      memberId,
      kind,
      title: files.length > 1 ? `${baseTitle} (${i + 1} of ${files.length})` : baseTitle,
      date,
      doctor,
      hospital,
      tags,
      notes,
    }));
    if (failed) {
      setError('Some files were not saved. Choose them again to retry.');
      setFiles([]);
      router.refresh();
    } else {
      router.push(`/members/${memberId}`);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="u-member" className="label">
            Whose paper is it? *
          </label>
          <select id="u-member" className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="u-kind" className="label">
            Type
          </label>
          <select id="u-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as FileKind)}>
            {FILE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="u-title" className="label">
            Title
          </label>
          <input
            id="u-title"
            className="input"
            placeholder={`e.g. ${kind === 'lab' ? 'Blood test (CBC)' : kind === 'scan' ? 'MRI lower back' : kindLabel(kind)}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={110}
          />
        </div>
        <div>
          <label htmlFor="u-date" className="label">
            Date on the paper
          </label>
          <input id="u-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="u-doctor" className="label">
            Doctor
          </label>
          <input id="u-doctor" className="input" value={doctor} onChange={(e) => setDoctor(e.target.value)} maxLength={120} />
        </div>
        <div>
          <label htmlFor="u-hospital" className="label">
            Clinic, hospital or lab
          </label>
          <input
            id="u-hospital"
            className="input"
            value={hospital}
            onChange={(e) => setHospital(e.target.value)}
            maxLength={160}
          />
        </div>
      </div>
      <div>
        <label htmlFor="u-tags" className="label">
          Keywords for search
        </label>
        <input
          id="u-tags"
          className="input"
          placeholder="e.g. surgery, back pain, fever"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          maxLength={300}
        />
      </div>
      <div>
        <label htmlFor="u-notes" className="label">
          Notes
        </label>
        <textarea
          id="u-notes"
          className="input"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
        />
      </div>

      <div>
        <span className="label">Files *</span>
        <FilePickers onFiles={(picked) => setFiles((list) => [...list, ...picked])} disabled={busy} big />
        {files.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {files.map((file, i) => (
              <li key={`${file.name}-${i}`} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <button
                  type="button"
                  className="text-slate-400 hover:text-red-700"
                  onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
                  aria-label={`Remove ${file.name}`}
                  disabled={busy}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-slate-500">Photos, PDFs and audio recordings, up to 200 MB each.</p>
      </div>

      <JobList jobs={jobs} />
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary min-h-12 px-6" disabled={busy || !files.length || !memberId}>
        {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Save {files.length > 1 ? `${files.length} files` : ''}
      </button>
    </form>
  );
}
