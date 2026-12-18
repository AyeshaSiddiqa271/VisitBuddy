import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, readSession } from '@/lib/server/auth';
import { isWorkspaceActive } from '@/lib/server/access';
import { loadFamily } from '@/lib/server/page-data';
import { ageFrom } from '@/lib/format';
import { AppNav, type NavMember } from '@/components/AppNav';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // The proxy already redirects; pages check again and never rely on it alone.
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect('/login');
  // A revoked or deleted access code: clear the cookie and say why on the login page.
  if (!(await isWorkspaceActive(session.wid))) redirect('/api/auth/logout');

  const data = await loadFamily();
  const members: NavMember[] = data.members.map((m) => ({
    id: m.id,
    name: m.name,
    color: m.color,
    photo: m.photo,
    subtitle: [m.relation, ageFrom(m.birthDate)].filter(Boolean).join(' · '),
  }));

  return (
    <div className="min-h-screen pb-28 lg:pb-12 lg:pl-72 print:p-0">
      <AppNav members={members} isAdmin={session.role === 'admin'} />
      <main className="mx-auto w-full max-w-4xl px-4 pt-4 sm:px-6 sm:pt-6 lg:pt-10">{children}</main>
    </div>
  );
}
