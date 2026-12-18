import { notFound } from 'next/navigation';
import { BackLink } from '@/components/BackLink';
import { SmartNoteView } from '@/components/smart/SmartNoteView';
import { aiConfigured } from '@/lib/server/ai';
import { loadFamily } from '@/lib/server/page-data';

export const dynamic = 'force-dynamic';

export default async function SmartNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadFamily();
  const note = data.smartNotes.find((n) => n.id === id);
  if (!note) notFound();
  const memberName = data.members.find((m) => m.id === note.memberId)?.name ?? null;

  return (
    <div>
      <BackLink href="/smart">Smart notes</BackLink>
      <SmartNoteView note={note} memberName={memberName} aiReady={aiConfigured()} />
    </div>
  );
}
