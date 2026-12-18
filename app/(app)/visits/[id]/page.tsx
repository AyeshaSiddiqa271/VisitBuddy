import { notFound } from 'next/navigation';
import { AudioRecorder } from '@/components/AudioRecorder';
import { AutoRefresh } from '@/components/AutoRefresh';
import { BackLink } from '@/components/BackLink';
import { ChecklistPanel } from '@/components/ChecklistPanel';
import { FileCard } from '@/components/FileCard';
import { NotesEditor } from '@/components/NotesEditor';
import { QuickUpload } from '@/components/UploadForm';
import { VisitHeader } from '@/components/VisitHeader';
import { loadFamily } from '@/lib/server/page-data';
import { emptyNotes } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadFamily();
  const visit = data.visits.find((v) => v.id === id);
  const member = visit && data.members.find((m) => m.id === visit.memberId);
  if (!visit || !member) notFound();

  const files = data.files
    .filter((f) => f.visitId === visit.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));

  return (
    <div>
      <AutoRefresh />
      <BackLink href={`/members/${member.id}`}>{member.name}</BackLink>
      <div className="space-y-4">
        <VisitHeader visit={visit} member={member} members={members} files={files} />

        <div className="grid gap-4 lg:grid-cols-2">
          <ChecklistPanel visitId={visit.id} items={visit.checklist} />

          <section className="card space-y-3" aria-labelledby="files-title">
            <h2 id="files-title" className="text-base font-semibold">
              Recording and papers
            </h2>
            <AudioRecorder visitId={visit.id} memberId={member.id} />
            <QuickUpload
              visit={{
                id: visit.id,
                memberId: member.id,
                date: visit.dateTime.slice(0, 10),
                doctor: visit.doctor,
                clinic: visit.clinic,
              }}
            />
            {files.length > 0 && (
              <div className="space-y-3 pt-1">
                {files.map((file) => (
                  <FileCard key={file.id} file={file} />
                ))}
              </div>
            )}
          </section>
        </div>

        <NotesEditor
          visitId={visit.id}
          notes={{ ...emptyNotes(), ...visit.notes }}
          followUpDate={visit.followUpDate}
        />
      </div>
    </div>
  );
}
