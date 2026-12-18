import { createAccessCode } from '@/lib/server/access';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Body: { label, days? }. Administrator only. */
export function POST(request: Request): Promise<Response> {
  return handle(request, async () => createAccessCode(await readJsonObject(request)), { admin: true });
}
