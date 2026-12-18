import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  createSessionToken,
  loginConfigProblem,
  sessionCookieOptions,
  verifyAdminLogin,
  type Session,
} from '@/lib/server/auth';
import { authenticateCode } from '@/lib/server/access';
import { errorResponse, sleep } from '@/lib/server/errors';
import { readJsonObject } from '@/lib/server/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  try {
    const problem = loginConfigProblem();
    if (problem) return Response.json({ error: problem }, { status: 503 });

    const body = await readJsonObject(request);
    // The administrator types a username too; everybody else just their access code.
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    let session: Session | null = null;
    if (username) {
      if (verifyAdminLogin(username, body.code)) session = { role: 'admin', wid: 'admin' };
    } else {
      const found = await authenticateCode(body.code);
      if (found) session = { role: 'user', wid: found.wid };
    }
    if (!session) {
      // A small delay makes guessing the code slow without any server state.
      await sleep(700);
      return Response.json({ error: 'Incorrect code. Try again.' }, { status: 401 });
    }

    const token = createSessionToken(session);
    if (!token) return Response.json({ error: 'Could not start a session.' }, { status: 503 });
    const response = NextResponse.json({ ok: true, role: session.role });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(request));
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
