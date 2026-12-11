// Cookie sessions (sessions.token_hash = sha256 of the cookie token) and G12 guards for API routes and pages.
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { query } from './db';
import { verifyScrypt } from './password';
import { apiAccess, pageAccess, type ApiAction, type Role } from './rules';

export const SESSION_COOKIE = 'rc_session';
export const SESSION_TTL_S = 12 * 60 * 60;

export interface SessionUser {
  id: number;
  username: string;
  role: Role;
  unitCode: string | null;
}

export const HOME_BY_ROLE: Record<Role, string> = { staff: '/submit', reviewer: '/results', admin: '/telemetry' };

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

type UserRow = { id: number; username: string; role: Role; unit_code: string | null };
const toUser = (r: UserRow): SessionUser => ({ id: r.id, username: r.username, role: r.role, unitCode: r.unit_code });

/** Returns the user when username/password match, else null. */
export async function checkCredentials(username: string, password: string): Promise<SessionUser | null> {
  const rows = await query<UserRow & { password_hash: string }>(
    'SELECT id, username, role, unit_code, password_hash FROM users WHERE username = $1',
    [username],
  );
  const row = rows[0];
  if (!row || !password) return null;
  let ok = false;
  if (row.password_hash.startsWith('$2')) {
    const r = await query<{ ok: boolean }>('SELECT crypt($1, $2) = $2 AS ok', [password, row.password_hash]);
    ok = r[0]?.ok === true;
  } else {
    ok = verifyScrypt(password, row.password_hash);
  }
  return ok ? toUser(row) : null;
}

/** Creates a session row and returns the raw cookie token. */
export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))`,
    [sha256(token), userId, SESSION_TTL_S],
  );
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}

export async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await query<UserRow>(
    `SELECT u.id, u.username, u.role, u.unit_code
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

/** Signed-in user of the current request (route handlers and server components). */
export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return userFromToken(jar.get(SESSION_COOKIE)?.value);
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_S,
    secure: process.env.COOKIE_SECURE === '1',
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export function jsonError(status: number, error: string, extra: Record<string, unknown> = {}, headers?: HeadersInit) {
  return NextResponse.json({ error, ...extra }, { status, headers });
}

/** G12 for API routes: { user } when allowed, else { res } holding a 401/403 response. */
export async function requireApi(
  action: ApiAction,
): Promise<{ user: SessionUser; res?: undefined } | { user?: undefined; res: NextResponse }> {
  const user = await currentUser();
  const code = apiAccess(user?.role, action);
  if (code === 401) return { res: jsonError(401, 'กรุณาเข้าสู่ระบบ') };
  if (code === 403) return { res: jsonError(403, 'ไม่มีสิทธิ์ใช้งาน') };
  return { user: user! };
}

/** G12 for server-component pages: redirects to /login when signed out or not allowed. */
export async function requirePage(pathname: string): Promise<SessionUser> {
  const user = await currentUser();
  if (pageAccess(user?.role, pathname) !== 'allow') redirect('/login');
  return user!;
}
