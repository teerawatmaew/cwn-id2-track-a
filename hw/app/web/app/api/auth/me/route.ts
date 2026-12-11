// GET /api/auth/me — current user, or 401 when signed out.
import { NextResponse } from 'next/server';
import { currentUser, HOME_BY_ROLE, jsonError } from '../../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  if (!user) return jsonError(401, 'กรุณาเข้าสู่ระบบ');
  return NextResponse.json({ user: { username: user.username, role: user.role, unitCode: user.unitCode }, home: HOME_BY_ROLE[user.role] });
}
