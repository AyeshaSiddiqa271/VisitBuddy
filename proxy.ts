import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, readSession } from '@/lib/server/auth';

/**
 * Access gate (Next.js 16 "proxy", formerly middleware).
 * - /api/auth/* is open (login, logout).
 * - Every other /api/* call needs the session cookie, otherwise 401 JSON.
 * - /s/<token> (shared visit) and /e/<token> (emergency card) are open; the
 *   signed token in the address is checked by those pages.
 * - /welcome (the landing page) is open. Visitors without the cookie who open
 *   the home page are sent there; other pages redirect to /login.
 * - /admin and /api/admin/* are for the administrator only.
 * API handlers and pages check the cookie again themselves.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const signedIn = session !== null;

  if (pathname.startsWith('/api/')) {
    if (pathname.startsWith('/api/auth/')) return NextResponse.next();
    if (!signedIn) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
    if (pathname.startsWith('/api/admin/') && session.role !== 'admin') {
      return NextResponse.json({ error: 'Only the administrator can do this.' }, { status: 403 });
    }
    return NextResponse.next();
  }

  // Share links and emergency cards open without the code: the signed link is the key.
  if (pathname.startsWith('/s/') || pathname.startsWith('/e/') || pathname === '/welcome') {
    return NextResponse.next();
  }

  if (pathname === '/login') {
    return signedIn ? NextResponse.redirect(new URL('/', request.url)) : NextResponse.next();
  }

  if (!signedIn) return NextResponse.redirect(new URL(pathname === '/' ? '/welcome' : '/login', request.url));
  if (pathname.startsWith('/admin') && session.role !== 'admin') return NextResponse.redirect(new URL('/', request.url));
  return NextResponse.next();
}

export const config = {
  // Skip Next.js internals and the public app icons / manifest.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|manifest.webmanifest).*)'],
};
