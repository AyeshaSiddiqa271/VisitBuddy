import { TriangleAlert } from 'lucide-react';
import { ageFrom, formatDate } from '@/lib/format';
import type { Member } from '@/lib/types';

/** The emergency card itself: big, plain, readable in a hurry. Also used for printing. */
export function EmergencyCard({
  member,
  qrSvg,
  photo,
  showNotes = false,
}: {
  member: Member;
  qrSvg?: string;
  /** Photo address; only on the family's own (printable) card, never on the public QR page. */
  photo?: string | null;
  showNotes?: boolean;
}) {
  const age = ageFrom(member.birthDate);
  const rows: [string, string][] = [
    ['Health conditions', member.conditions],
    ['Regular medicines', member.medicines],
    ['Emergency contacts', member.emergencyContacts ?? ''],
    ...(showNotes ? ([['Other notes', member.notes]] as [string, string][]) : []),
  ];
  const filled = rows.filter(([, v]) => v);

  return (
    <article className="overflow-hidden rounded-3xl border-2 border-red-600 bg-white shadow-sm print:shadow-none">
      <header className="flex items-center justify-between gap-3 bg-red-600 px-4 py-2 text-white">
        <span className="text-sm font-bold uppercase tracking-wider">Emergency medical card</span>
        <span className="text-xl font-bold" aria-hidden="true">
          +
        </span>
      </header>
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo}
                alt={`Photo of ${member.name}`}
                className="mb-2 h-16 w-16 rounded-2xl object-cover ring-2 ring-red-100 sm:h-20 sm:w-20"
              />
            )}
            <h1 className="break-words text-xl font-bold min-[360px]:text-2xl">{member.name}</h1>
            <p className="text-slate-600">
              {[age, member.birthDate ? `born ${formatDate(member.birthDate)}` : ''].filter(Boolean).join(' · ')}
            </p>
          </div>
          {qrSvg && (
            <figure className="w-24 shrink-0 text-center min-[360px]:w-28 sm:w-36">
              <div className="w-full [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <figcaption className="mt-1 text-xs text-slate-500">Scan for this card</figcaption>
            </figure>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl bg-red-50 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-800">Blood group</p>
            <p className="text-2xl font-bold text-red-700">{member.bloodGroup || 'Unknown'}</p>
          </div>
          <div className="min-w-40 flex-1 rounded-xl bg-amber-50 px-3 py-2">
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-amber-900">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Allergies
            </p>
            <p className="break-words text-lg font-bold text-amber-900">{member.allergies || 'None known'}</p>
          </div>
        </div>
        {filled.length > 0 && (
          <dl className="space-y-2">
            {filled.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="whitespace-pre-line break-words text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}
