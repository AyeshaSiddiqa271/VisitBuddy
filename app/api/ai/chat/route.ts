import { chat } from '@/lib/server/smart';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Ask a question about the signed-in person's own records. */
export function POST(request: Request): Promise<Response> {
  return handle(request, async () => chat(await readJsonObject(request)));
}
