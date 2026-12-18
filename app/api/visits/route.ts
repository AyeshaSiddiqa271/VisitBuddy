import { createVisit } from '@/lib/server/family';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<Response> {
  return handle(request, async () => createVisit(await readJsonObject(request)));
}
