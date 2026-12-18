import { ServiceError } from '@/lib/server/errors';
import { deleteFile, updateFile } from '@/lib/server/family';
import { fileResponse } from '@/lib/server/file-response';
import { handle, readJsonObject, withSession } from '@/lib/server/route';
import { readData } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** Opens a stored paper, photo or recording for the signed-in family. */
export function GET(request: Request, { params }: Context): Promise<Response> {
  return withSession(request, async () => {
    const { id } = await params;
    const file = (await readData()).files.find((f) => f.id === id);
    if (!file) throw new ServiceError('That record was not found.', 404);
    return fileResponse(file);
  });
}

export function PATCH(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => updateFile((await params).id, await readJsonObject(request)));
}

export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => deleteFile((await params).id));
}
