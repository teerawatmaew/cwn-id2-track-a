// POST /api/auth/login — JSON {username, password} or a plain HTML form post (FR-01).
import { NextResponse, type NextRequest } from 'next/server';
import { checkCredentials, createSession, HOME_BY_ROLE, jsonError, setSessionCookie } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BAD_LOGIN = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';

export async function POST(req: NextRequest) {
  const isForm = !(req.headers.get('content-type') ?? '').includes('application/json');
  let username = '';
  let password = '';
  try {
    if (isForm) {
      const f = await req.formData();
      username = String(f.get('username') ?? '');
      password = String(f.get('password') ?? '');
    } else {
      const b = await req.json();
      username = String(b?.username ?? '');
      password = String(b?.password ?? '');
    }
  } catch {
    return jsonError(400, 'คำขอไม่ถูกต้อง');
  }

  const user = await checkCredentials(username.trim(), password);
  if (!user) {
    if (isForm) return NextResponse.redirect(new URL('/login?error=1', req.url), 303);
    return jsonError(401, BAD_LOGIN);
  }

  const token = await createSession(user.id);
  const home = HOME_BY_ROLE[user.role];
  const res = isForm
    ? NextResponse.redirect(new URL(home, req.url), 303)
    : NextResponse.json({ ok: true, user: { username: user.username, role: user.role, unitCode: user.unitCode }, home });
  setSessionCookie(res, token);
  return res;
}
