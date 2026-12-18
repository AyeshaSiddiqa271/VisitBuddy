'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '@/lib/client/api';
import type { AdminOverview, CodeSummary } from '@/lib/server/access';

function ago(iso: string | null, now: number | null): string {
  if (!iso) return 'Never';
  if (now === null) return '';
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 2) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function CopyButton({ text, label, className = 'btn btn-secondary' }: { text: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const area = document.createElement('textarea');
          area.value = text;
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          area.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

const STATUS = {
  active: 'bg-emerald-50 text-emerald-700',
  revoked: 'bg-red-50 text-red-700',
  expired: 'bg-stone-100 text-slate-600',
} as const;

function CodeRow({ item, now }: { item: CodeSummary; now: number | null }) {
  const router = useRouter();
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  const masked = item.code.replace(/[A-Z0-9]/g, (c, i) => (i >= item.code.length - 4 ? c : '•'));
  const invite = () =>
    `Your VisitBuddy access code is ${item.code}\nOpen ${window.location.origin}/login and type it in. Keep it private.`;

  return (
    <li className="card space-y-3" data-testid="code-row">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold">{item.label}</h3>
        <span className={`chip ${STATUS[item.status]}`}>{item.status === 'active' ? 'Active' : item.status === 'revoked' ? 'Switched off' : 'Expired'}</span>
        {item.expiresAt && item.status === 'active' && (
          <span className="text-xs text-slate-500">until {new Date(item.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-xl bg-stone-100 px-3 py-2 font-mono text-[15px] font-semibold tracking-wide" data-testid="code-value">
          {shown ? item.code : masked}
        </code>
        <button type="button" className="btn btn-ghost px-3" onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide code' : 'Show code'}>
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
        <CopyButton text={item.code} label="Copy code" />
        <button
          type="button"
          className="btn btn-ghost px-3 text-teal-700"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite());
            } catch {
              /* the code button covers browsers without clipboard access */
            }
          }}
        >
          Copy invite message
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs font-bold text-slate-400">Last active</dt>
          <dd className="font-medium">{ago(item.usage.lastActiveAt, now)}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-slate-400">Last did</dt>
          <dd className="font-medium">{item.usage.lastAction || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-slate-400">Saved</dt>
          <dd className="font-medium">
            {item.counts.people} people · {item.counts.visits} visits · {item.counts.papers} papers · {item.counts.smartNotes} notes
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-slate-400">AI used</dt>
          <dd className="font-medium">
            {item.usage.organize} organized · {item.usage.chat} chats · {item.usage.speech} listens
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => run(() => api(`/api/admin/codes/${item.id}`, 'PATCH', { revoked: item.status !== 'revoked' }))}
        >
          {item.status === 'revoked' ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
          {item.status === 'revoked' ? 'Switch on again' : 'Switch off'}
        </button>
        <button
          type="button"
          className="btn btn-danger ml-auto"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Delete “${item.label}” and everything saved under this code? This cannot be undone.`)) {
              void run(() => api(`/api/admin/codes/${item.id}`, 'DELETE'));
            }
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  );
}

export function AdminPanel({ overview, aiReady, aiModel, dailyLimit }: { overview: AdminOverview; aiReady: boolean; aiModel: string; dailyLimit: number }) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [days, setDays] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ label: string; code: string } | null>(null);
  useEffect(() => setNow(Date.now()), [overview]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !label.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const made = await api<{ code: string }>('/api/admin/codes', 'POST', { label, days: Number(days) });
      setCreated({ label: label.trim(), code: made.code });
      setLabel('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the code.');
    } finally {
      setBusy(false);
    }
  };

  const t = overview.totals;
  const tiles = [
    { label: 'Access codes', value: `${t.active} / ${t.codes}`, hint: 'active / total', icon: KeyRound },
    { label: 'Active now', value: t.activeNow, hint: 'last 5 minutes', icon: Users },
    { label: 'Active today', value: t.active24h, hint: 'last 24 hours', icon: Users },
    { label: 'This week', value: t.active7d, hint: 'last 7 days', icon: Users },
    { label: 'AI requests today', value: t.aiToday, hint: `limit ${dailyLimit} each`, icon: Sparkles },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <ShieldCheck className="h-6 w-6 text-teal-600" aria-hidden="true" />
          Admin
        </h1>
        <p className="mt-1 text-slate-600">
          Make access codes for other families and see who is using the app. You see counts and times only, never anyone’s
          records.
        </p>
      </div>

      <p
        role="status"
        className={`rounded-2xl px-4 py-3 text-sm font-medium ${aiReady ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}
      >
        {aiReady
          ? `AI helper is on (${aiModel}).`
          : 'AI helper is off: add the OPENAI_API_KEY setting to the server to switch on smart notes, chat and listening.'}
      </p>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Usage">
        {tiles.map(({ label: name, value, hint, icon: Icon }) => (
          <li key={name} className="card p-3 sm:p-3">
            <Icon className="h-4 w-4 text-teal-600" aria-hidden="true" />
            <p className="mt-1 text-2xl font-extrabold leading-none" data-testid={`stat-${name}`}>
              {value}
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-700">{name}</p>
            <p className="text-[11px] text-slate-400">{hint}</p>
          </li>
        ))}
      </ul>

      <form onSubmit={create} className="card space-y-3" noValidate>
        <h2 className="text-base font-bold">Create an access code</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <div>
            <label htmlFor="code-label" className="label">
              Who is it for?
            </label>
            <input
              id="code-label"
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Aunt Sara’s family"
              maxLength={60}
            />
          </div>
          <div>
            <label htmlFor="code-days" className="label">
              Works for
            </label>
            <select id="code-days" className="input" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="0">No end date</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary min-h-12" disabled={busy || !label.trim()}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            Create code
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {created && (
          <div role="status" className="rounded-2xl border border-teal-200 bg-teal-50 p-3" data-testid="new-code">
            <p className="text-sm font-semibold text-teal-900">New code for {created.label}</p>
            <p className="mt-1 break-all font-mono text-xl font-bold tracking-wide">{created.code}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton text={created.code} label="Copy code" />
              <CopyButton
                text={`Your VisitBuddy access code is ${created.code}\nOpen ${typeof window !== 'undefined' ? window.location.origin : ''}/login and type it in. Keep it private.`}
                label="Copy invite message"
              />
            </div>
          </div>
        )}
      </form>

      <section aria-labelledby="codes-h">
        <h2 id="codes-h" className="mb-3 px-1 text-base font-bold">
          Your codes
        </h2>
        {overview.codes.length === 0 ? (
          <p className="card text-sm text-slate-500">No codes yet. Create the first one above and send it to the person.</p>
        ) : (
          <ul className="space-y-3">
            {overview.codes.map((item) => (
              <CodeRow key={item.id} item={item} now={now} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
