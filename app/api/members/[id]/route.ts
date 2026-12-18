import { deleteMember, updateMember } from '@/lib/server/family';
import { handle, readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export function PATCH(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => updateMember((await params).id, await readJsonObject(request)));
}

export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => deleteMember((await params).id));
}
