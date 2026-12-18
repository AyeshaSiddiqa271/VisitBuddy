import Link from 'next/link';
import { Search, Upload } from 'lucide-react';
import { EmptyNote, VisitCard } from '@/components/cards';
import { FileCard } from '@/components/FileCard';
import { searchFamily } from '@/lib/search';
import { loadFamily } from '@/lib/server/page-data';
import { FILE_KINDS } from '@/lib/types';

export const dynamic = 'force-dynamic';

type Params = { q?: string; member?: string; kind?: string };

export default async function RecordsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const q = (params.q ?? '').slice(0, 200);
  const memberId = params.member ?? '';
  const kind = params.kind ?? '';
  const data = await loadFamily();
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const byId = new Map(data.members.map((m) => [m.id, m]));
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));
  const results = searchFamily(data, { q, memberId, kind });
  const filtered = Boolean(q || memberId || kind);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Records</h1>
        <Link href="/records/upload" className="btn btn-primary">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload
        </Link>
      </div>

      <form className="card grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search, e.g. surgery, fever, MRI"
            aria-label="Search words"
            className="input pl-10"
          />
        </div>
        <select name="member" defaultValue={memberId} className="input" aria-label="Family member">
          <option value="">Everyone</option>
          {data.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select name="kind" defaultValue={kind} className="input" aria-label="Type">
          <option value="">All types</option>
          <option value="visit">Visits</option>
          {FILE_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      <p className="mb-3 mt-5 text-sm text-slate-500">
        {results.length} {results.length === 1 ? 'result' : 'results'}
        {q ? ` for “${q}”` : ''}
        {filtered && (
          <>
            {' · '}
            <Link href="/records" className="text-teal-700 hover:underline">
              Clear
            </Link>
          </>
        )}
      </p>

      {results.length ? (
        <div className="space-y-3">
          {results.map((r) =>
            r.type === 'visit' ? (
              <VisitCard key={`v-${r.visit.id}`} visit={r.visit} member={byId.get(r.visit.memberId)} />
            ) : (
              <FileCard key={`f-${r.file.id}`} file={r.file} memberName={names.get(r.file.memberId)} members={members} />
            )
          )}
        </div>
      ) : (
        <EmptyNote>
          {filtered ? 'Nothing found. Try another word.' : 'Nothing saved yet. Upload a paper or plan a visit.'}
        </EmptyNote>
      )}
    </div>
  );
}
