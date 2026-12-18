import { handle, readJsonObject } from '@/lib/server/route';
import { createVisitShare, stopVisitShares } from '@/lib/server/sharing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** A read-only link to this visit, plus the latest visit data for the message. */
export function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const body = await readJsonObject(request);
    return createVisitShare((await params).id, body.days);
  });
}

/** Stop sharing: every link sent for this visit stops working. */
export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => stopVisitShares((await params).id));
}
