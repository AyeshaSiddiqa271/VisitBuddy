import { createSmartNote } from '@/lib/server/smart';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
/** Organizing a long text can take a while. */
export const maxDuration = 60;

export function POST(request: Request): Promise<Response> {
  return handle(request, async () => createSmartNote(await readJsonObject(request)));
}
