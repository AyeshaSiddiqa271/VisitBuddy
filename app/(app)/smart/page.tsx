import Link from 'next/link';
import { ChevronRight, Sparkles } from 'lucide-react';
import { SmartComposer } from '@/components/smart/SmartComposer';
import { ProblemIcon } from '@/components/smart/problem';
import { aiConfigured } from '@/lib/server/ai';
import { loadFamily } from '@/lib/server/page-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Smart notes · VisitBuddy' };

export default async function SmartPage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const { member } = await searchParams;
  const data = await loadFamily();
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));
  const names = new Map(members.map((m) => [m.id, m.name]));
  const notes = [...data.smartNotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Sparkles className="h-6 w-6 text-teal-600" aria-hidden="true" />
          Smart notes
        </h1>
        <p className="mt-1 text-slate-600">
          Paste messy notes in any amount. The AI sorts them into the person, problems, medicines and what to do next.
        </p>
      </div>

      <SmartComposer
        members={members}
        aiReady={aiConfigured()}
        defaultMemberId={members.some((m) => m.id === member) ? member : ''}
      />

      {notes.length > 0 && (
        <section aria-labelledby="saved-h">
          <h2 id="saved-h" className="mb-3 px-1 text-base font-bold">
            Your organized notes
          </h2>
          <ul className="space-y-3">
            {notes.map((n) => {
              const first = n.result.problems[0];
              const who = n.result.patient.name || (n.memberId ? names.get(n.memberId) : '') || '';
              return (
                <li key={n.id}>
                  <Link href={`/smart/${n.id}`} className="card flex items-center gap-3 p-3 transition hover:border-teal-200 sm:p-4">
                    <ProblemIcon category={first?.category ?? 'other'} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{n.result.title}</span>
                      <span className="block truncate text-sm text-slate-500">
                        {[who, new Date(n.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {n.result.problems.length > 0 && (
                        <span className="mt-1 block truncate text-sm text-slate-600">
                          {n.result.problems.map((p) => p.title).join(', ')}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
