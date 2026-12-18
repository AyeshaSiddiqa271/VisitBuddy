import { errorResponse } from '@/lib/server/errors';
import { fileResponse } from '@/lib/server/file-response';
import { findSharedVisit } from '@/lib/server/sharing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ token: string; fileId: string }> };

/** A paper of a shared visit, opened from the share link (no family code needed). */
export async function GET(_request: Request, { params }: Context): Promise<Response> {
  try {
    const { token, fileId } = await params;
    const shared = await findSharedVisit(token);
    const file = shared?.files.find((f) => f.id === fileId);
    if (!file) {
      return new Response('This link has expired or was stopped.', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    return await fileResponse(file);
  } catch (err) {
    return errorResponse(err);
  }
}
