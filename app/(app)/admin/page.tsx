import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { adminOverview, dailyAiLimit } from '@/lib/server/access';
import { aiConfigured } from '@/lib/server/ai';
import { SESSION_COOKIE, readSession } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin · VisitBuddy' };

export default async function AdminPage() {
  // Administrator only (the proxy checks too).
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (session?.role !== 'admin') redirect('/');

  return (
    <AdminPanel
      overview={await adminOverview()}
      aiReady={aiConfigured()}
      aiModel={process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'}
      dailyLimit={dailyAiLimit()}
    />
  );
}
