import { MemberForm } from '@/components/MemberForm';
import { BackLink } from '@/components/BackLink';

export default function NewMemberPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/">Home</BackLink>
      <h1 className="mb-4 text-xl font-semibold">Add a family member</h1>
      <MemberForm />
    </div>
  );
}
