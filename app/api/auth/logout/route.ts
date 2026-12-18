import { NextResponse } from 'next/server';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Where a person lands when their code was revoked: clear the cookie, then explain on the login page. */
export async function GET(request: Request): Promise<Response> {
  const response = NextResponse.redirect(new URL('/login?ended=1', request.url));
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(request), maxAge: 0 });
  return response;
}

export async function POST(request: Request): Promise<Response> {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(request), maxAge: 0 });
  return response;
}
