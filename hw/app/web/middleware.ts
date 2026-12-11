// G12 page guard: /submit /results /report /telemetry. Signed out → /login · wrong role → 403.
// Edge middleware cannot use pg, so the role comes from /api/auth/me on this same server.
// API routes are not matched here (they check G12 themselves and large multipart bodies must not pass middleware).
import { NextResponse, type NextRequest } from 'next/server';
import { pageAccess, type Role } from './lib/rules';

const SESSION_COOKIE = 'rc_session';

async function roleOf(req: NextRequest): Promise<Role | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const origin = process.env.INTERNAL_ORIGIN || `http://127.0.0.1:${process.env.PORT || '3430'}`;
  try {
    const r = await fetch(`${origin}/api/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const body = (await r.json()) as { user?: { role?: Role } };
    return body.user?.role ?? null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const access = pageAccess(await roleOf(req), req.nextUrl.pathname);
  if (access === 'allow') return NextResponse.next();
  if (access === 'login') {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return new NextResponse('403 Forbidden · ไม่มีสิทธิ์เข้าหน้านี้', {
    status: 403,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export const config = {
  matcher: ['/submit', '/submit/:path*', '/results', '/results/:path*', '/report', '/report/:path*', '/telemetry', '/telemetry/:path*'],
};
