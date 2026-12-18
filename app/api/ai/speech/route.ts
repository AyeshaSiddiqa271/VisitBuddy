import { speech } from '@/lib/server/smart';
import { readJsonObject, withSession } from '@/lib/server/route';
import { touchActivity } from '@/lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** A summary read aloud, as MP3. */
export function POST(request: Request): Promise<Response> {
  return withSession(request, async (session) => {
    const audio = await speech(await readJsonObject(request));
    await touchActivity(session.wid, 'Listened to a summary');
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, no-store' } });
  });
}
