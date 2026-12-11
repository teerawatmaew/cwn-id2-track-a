// POST /api/test/dispatcher {"paused": true|false} — stops or resumes Dispatcher claims.
import { NextResponse } from 'next/server';
import { query } from '../../../../lib/db';
import { testApiDenied } from '../../../../lib/test-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const denied = testApiDenied(req);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  if (typeof body?.paused !== 'boolean') {
    return NextResponse.json({ error: 'body must be {"paused": true|false}' }, { status: 400 });
  }
  await query(
    `INSERT INTO dispatcher_state (id, paused, consecutive_urgent, next_seq) VALUES (1, $1, 0, 0)
     ON CONFLICT (id) DO UPDATE SET paused = EXCLUDED.paused`,
    [body.paused],
  );
  return NextResponse.json({ ok: true, paused: body.paused });
}
