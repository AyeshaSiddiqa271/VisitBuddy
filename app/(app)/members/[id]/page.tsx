import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarPlus, Upload } from 'lucide-react';
import { EmptyNote, SectionHeader, VisitCard } from '@/components/cards';
import { FileCard } from '@/components/FileCard';
import { MemberHero } from '@/components/MemberHero';
import { ProfileTabs } from '@/components/ProfileTabs';
import { ageFrom, formatDate } from '@/lib/format';
import { loadFamily } from '@/lib/server/page-data';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function MemberPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === 'visits' || rawTab === 'papers' ? rawTab : 'overview';
  const data = await loadFamily();
  const member = data.members.find((m) => m.id === id);
  if (!member) notFound();
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));

  const visits = data.visits.filter((v) => v.memberId === id);
  const upcoming = visits.filter((v) => v.status === 'planned').sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const past = visits.filter((v) => v.status === 'done').sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  const papers = data.files
    .filter((f) => f.memberId === id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const age = ageFrom(member.birthDate);
  const details: [string, string][] = [
    ['Birth date', member.birthDate ? `${formatDate(member.birthDate)}${age ? ` (${age})` : ''}` : ''],
    ['Blood group', member.bloodGroup],
    ['Allergies', member.allergies],
    ['Health conditions', member.conditions],
    ['Regular medicines', member.medicines],
    ['Emergency contacts', member.emergencyContacts ?? ''],
    ['Other notes', member.notes],
  ];
  const filled = details.filter(([, value]) => value);

  return (
    <div>
      <MemberHero member={member} />
      <ProfileTabs memberId={member.id} active={tab} visits={visits.length} papers={papers.length} />

      {tab === 'overview' && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link href={`/visits/new?member=${member.id}`} className="btn btn-primary min-h-12">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              New visit
            </Link>
            <Link href={`/records/upload?member=${member.id}`} className="btn btn-accent min-h-12">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload paper
            </Link>
          </div>

          {upcoming.length > 0 && (
            <>
              <SectionHeader title="Coming up" />
              <div className="space-y-3">
                {upcoming.map((visit) => (
                  <VisitCard key={visit.id} visit={visit} member={member} />
                ))}
              </div>
            </>
          )}

          <SectionHeader title="Health details" />
          <section className="card">
            {filled.length > 0 ? (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {filled.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</dt>
                    <dd
                      className={`mt-0.5 whitespace-pre-line ${
                        label === 'Allergies' ? 'font-semibold text-amber-800' : 'text-slate-800'
                      }`}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-slate-500">
                Tap Edit to add allergies, conditions and regular medicines. The doctor often asks.
              </p>
            )}
          </section>

          {past.length > 0 && (
            <>
              <SectionHeader
                title="Last visit"
                action={
                  <Link href={`/members/${member.id}?tab=visits`} className="btn btn-ghost px-3 text-teal-700">
                    All visits
                  </Link>
                }
              />
              <VisitCard visit={past[0]} member={member} />
            </>
          )}
        </>
      )}

      {tab === 'visits' && (
        <>
          <SectionHeader
            title={`${member.name}’s visits`}
            action={
              <Link href={`/visits/new?member=${member.id}`} className="btn btn-ghost px-3 text-teal-700">
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                New
              </Link>
            }
          />
          {visits.length ? (
            <div className="space-y-3">
              {[...upcoming, ...past].map((visit) => (
                <VisitCard key={visit.id} visit={visit} member={member} />
              ))}
            </div>
          ) : (
            <EmptyNote>No visits yet. Plan one with “New”.</EmptyNote>
          )}
        </>
      )}

      {tab === 'papers' && (
        <>
          <SectionHeader
            title={`${member.name}’s papers`}
            action={
              <Link href={`/records/upload?member=${member.id}`} className="btn btn-ghost px-3 text-teal-700">
                <Upload className="h-4 w-4" aria-hidden="true" />
                Upload
              </Link>
            }
          />
          {papers.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {papers.map((file) => (
                <FileCard key={file.id} file={file} members={members} />
              ))}
            </div>
          ) : (
            <EmptyNote>No papers yet. Prescriptions, lab reports and scans will show here.</EmptyNote>
          )}
        </>
      )}
    </div>
  );
}
