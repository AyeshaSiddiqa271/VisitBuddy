import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { BackLink } from '@/components/BackLink';
import { UploadForm } from '@/components/UploadForm';
import { loadFamily } from '@/lib/server/page-data';

export const dynamic = 'force-dynamic';

export default async function UploadPage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const { member } = await searchParams;
  const data = await loadFamily();
  const members = data.members.map((m) => ({ id: m.id, name: m.name }));

  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={member ? `/members/${member}` : '/'}>Back</BackLink>
      <h1 className="text-xl font-semibold">Save a medical paper</h1>
      <p className="mb-4 text-sm text-slate-500">
        Prescriptions, lab reports, X-rays, bills, vaccination cards or audio. Old ones too.
      </p>
      {members.length ? (
        <UploadForm members={members} defaultMemberId={member} />
      ) : (
        <div className="card text-center">
          <p className="text-slate-600">First add the person the papers belong to.</p>
          <Link href="/members/new" className="btn btn-primary mt-4">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add a family member
          </Link>
        </div>
      )}
    </div>
  );
}
