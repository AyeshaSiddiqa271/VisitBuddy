import { addFile } from '@/lib/server/family';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Saves the details of a file the browser has just uploaded to the Blob store. */
export function POST(request: Request): Promise<Response> {
  return handle(request, async () => addFile(await readJsonObject(request)));
}
