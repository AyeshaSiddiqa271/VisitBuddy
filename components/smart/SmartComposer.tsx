'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { api } from '@/lib/client/api';

/** The paste box: any amount of messy text in, one organized record out. */
export function SmartComposer({
  members,
  aiReady,
  defaultMemberId = '',
}: {
  members: { id: string; name: string }[];
  aiReady: boolean;
  defaultMemberId?: string;
}) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [memberId, setMemberId] = useState(defaultMemberId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || text.trim().length < 10) return;
    setBusy(true);
    setError(null);
    try {
      const note = await api<{ id: string }>('/api/smart', 'POST', { text, memberId: memberId || null });
      router.push(`/smart/${note.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not organize that text.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-3" noValidate>
      {!aiReady && (
        <p role="status" className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          The AI helper is not switched on yet. Ask the administrator to add the OpenAI key, then this works.
        </p>
      )}
      <div>
        <label htmlFor="smart-text" className="label">
          Paste your notes
        </label>
        <textarea
          id="smart-text"
          className="input min-h-48 resize-y"
          rows={9}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste anything: a doctor’s message, your own notes from the visit, a WhatsApp chat, a long report. Several pages is fine."
          maxLength={60000}
        />
        <p className="mt-1 text-xs text-slate-500">{text.length.toLocaleString('en')} / 60,000 characters</p>
      </div>
      {members.length > 0 && (
        <div>
          <label htmlFor="smart-member" className="label">
            Who is it about? (optional)
          </label>
          <select id="smart-member" className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">Let the AI find the name in the text</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary min-h-12 w-full text-base sm:w-auto" disabled={busy || text.trim().length < 10}>
        {busy ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-5 w-5" aria-hidden="true" />}
        {busy ? 'Organizing… this can take up to a minute' : 'Organize with AI'}
      </button>
    </form>
  );
}
