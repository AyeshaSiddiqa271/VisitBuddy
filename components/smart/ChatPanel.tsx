'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Send, Sparkles } from 'lucide-react';
import { api } from '@/lib/client/api';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

/** Ask questions about your own records (all of them, or just one smart note). */
export function ChatPanel({
  noteId,
  suggestions,
  aiReady,
  height = 'h-[60vh] min-h-[22rem]',
}: {
  noteId?: string;
  suggestions: string[];
  aiReady: boolean;
  height?: string;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [turns, busy]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    const history = turns;
    setTurns([...history, { role: 'user', content: q }]);
    setQuestion('');
    try {
      const { answer } = await api<{ answer: string }>('/api/ai/chat', 'POST', { question: q, history, noteId });
      setTurns((t) => [...t, { role: 'assistant', content: answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get an answer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card flex flex-col p-0 sm:p-0" aria-label="Ask about your records">
      <div className={`flex-1 space-y-3 overflow-y-auto p-4 ${height}`} aria-live="polite">
        {turns.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="max-w-xs text-sm text-slate-600">
              {aiReady
                ? 'Ask anything about the saved visits, notes and papers. Answers come only from your own records.'
                : 'The AI helper is not switched on yet. The administrator needs to add the OpenAI key first.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  disabled={busy || !aiReady}
                  className="rounded-full border border-teal-200 bg-white px-3 py-1.5 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn, i) => (
          <div key={i} className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <p
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${
                turn.role === 'user' ? 'bg-teal-600 text-white' : 'bg-stone-100 text-slate-800'
              }`}
            >
              {turn.content}
            </p>
          </div>
        ))}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Looking through your records…
          </p>
        )}
        <div ref={bottom} />
      </div>
      {error && (
        <p role="alert" className="border-t border-stone-100 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex gap-2 border-t border-stone-100 p-3"
      >
        <input
          className="input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question…"
          aria-label="Your question"
          maxLength={1000}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={busy || !question.trim()} aria-label="Send question">
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </section>
  );
}
