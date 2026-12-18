import { handle } from '@/lib/server/route';
import { resetCard } from '@/lib/server/sharing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** Reset the QR code: every printed or shared emergency card link stops working. */
export function DELETE(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => resetCard((await params).id));
}
