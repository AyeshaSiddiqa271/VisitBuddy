import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { renderSVG } from 'uqr';
import { CardActions } from '@/components/CardActions';
import { EmergencyCard } from '@/components/EmergencyCard';
import { MemberHero } from '@/components/MemberHero';
import { ProfileTabs } from '@/components/ProfileTabs';
import { cardToken } from '@/lib/server/sharing';
import { currentWorkspace } from '@/lib/server/store';
import { photoSrc } from '@/lib/types';
import { loadFamily } from '@/lib/server/page-data';

export const dynamic = 'force-dynamic';

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3300';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function EmergencyCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadFamily();
  const member = data.members.find((m) => m.id === id);
  if (!member) notFound();

  const url = `${await origin()}/e/${cardToken(member, await currentWorkspace())}`;
  const qrSvg = renderSVG(url, { ecc: 'M', border: 1 });

  return (
    <div>
      <div className="print:hidden">
        <MemberHero member={member} />
        <ProfileTabs
          memberId={member.id}
          active="card"
          visits={data.visits.filter((v) => v.memberId === id).length}
          papers={data.files.filter((f) => f.memberId === id).length}
        />
      </div>
      <div className="mx-auto mt-5 max-w-2xl space-y-4 print:mt-0">
        <EmergencyCard member={member} qrSvg={qrSvg} photo={photoSrc(member)} showNotes />
        <CardActions memberId={member.id} name={member.name} url={url} />
      </div>
    </div>
  );
}
