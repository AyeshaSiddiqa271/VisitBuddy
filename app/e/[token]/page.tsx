import type { Metadata } from 'next';
import { EmergencyCard } from '@/components/EmergencyCard';
import { Logo } from '@/components/Logo';
import { findCardMember } from '@/lib/server/sharing';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Emergency medical card · VisitBuddy',
  robots: { index: false, follow: false },
};

/** Opened by scanning a printed QR code: the card only, no visits or papers. */
export default async function PublicCardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const member = await findCardMember(token);

  return (
    <div className="min-h-screen px-4 py-5">
      <div className="mx-auto max-w-2xl space-y-4">
        {member ? (
          <EmergencyCard member={member} />
        ) : (
          <div className="card text-center">
            <h1 className="text-lg font-semibold">This card is no longer valid</h1>
            <p className="mt-2 text-slate-600">The family made a new QR code. Ask them for the new card.</p>
          </div>
        )}
        <div className="flex justify-center opacity-70">
          <Logo />
        </div>
      </div>
    </div>
  );
}
