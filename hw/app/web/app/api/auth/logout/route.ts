// POST /api/auth/logout — deletes the session row and clears the cookie.
import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookie, destroySession, SESSION_COOKIE } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  await destroySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isForm = !(req.headers.get('content-type') ?? '').includes('application/json');
  const res = isForm && req.headers.get('accept')?.includes('text/html')
    ? NextResponse.redirect(new URL('/login', req.url), 303)
    : NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
