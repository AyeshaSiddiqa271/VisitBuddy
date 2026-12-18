import { deleteAccessCode, updateAccessCode } from '@/lib/server/access';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** Body: { revoked?: boolean, label?: string }. Administrator only. */
export function PATCH(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => updateAccessCode((await params).id, await readJsonObject(request)), { admin: true });
}

/** Removes the code and everything saved under it. Administrator only. */
export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => deleteAccessCode((await params).id), { admin: true });
}
