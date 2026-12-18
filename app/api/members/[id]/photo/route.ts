import { removeMemberPhoto, setMemberPhoto } from '@/lib/server/family';
import { ServiceError } from '@/lib/server/errors';
import { fileResponse } from '@/lib/server/file-response';
import { handle, readJsonObject, withSession } from '@/lib/server/route';
import { readData } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** The member's profile photo (private; opens through a short-lived signed link). */
export function GET(request: Request, { params }: Context): Promise<Response> {
  return withSession(request, async () => {
    const { id } = await params;
    const member = (await readData()).members.find((m) => m.id === id);
    if (!member?.photo) throw new ServiceError('No photo.', 404);
    return fileResponse(member.photo, { cacheSeconds: 600 });
  });
}

/** Body: { pathname } of a photo the browser has just uploaded. */
export function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => setMemberPhoto((await params).id, await readJsonObject(request)));
}

export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => removeMemberPhoto((await params).id));
}
