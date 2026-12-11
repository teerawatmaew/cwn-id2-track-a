// GET /api/telemetry — admin only (FR-09): pending normal items + per-upstream up/down and response count.
import { NextResponse } from 'next/server';
import { query } from '../../../lib/db';
import { requireApi } from '../../../lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RECENT_MS = 30_000;

export async function GET() {
  const auth = await requireApi('telemetry');
  if (auth.res) return auth.res;

  const [p] = await query<{ pending: number }>(
    `SELECT count(*)::int AS pending FROM items WHERE urgent = false AND status IN ('QUEUED','PROCESSING')`,
  );
  const stats = await query<{
    upstream: string;
    response_count: number;
    last_response_at: Date | null;
    last_ok_at: Date | null;
    last_fail_at: Date | null;
  }>('SELECT upstream, response_count, last_response_at, last_ok_at, last_fail_at FROM upstream_stats ORDER BY upstream');
  const [paused] = await query<{ paused: boolean }>('SELECT paused FROM dispatcher_state WHERE id = 1');

  // down = last request to it failed, or it has been silent for 30 s while another upstream answered (DESIGN §6)
  const now = Date.now();
  const recent = (d: Date | null) => d !== null && now - new Date(d).getTime() <= RECENT_MS;
  const upstreams = stats.map((s) => {
    const lastFailed = s.last_fail_at !== null && (s.last_ok_at === null || s.last_fail_at > s.last_ok_at);
    const silent = !recent(s.last_response_at) && stats.some((o) => o !== s && recent(o.last_response_at));
    return {
      upstream: s.upstream,
      state: lastFailed || silent ? 'down' : 'up',
      count: s.response_count,
      lastResponseAt: s.last_response_at,
    };
  });

  return NextResponse.json(
    { pending: p.pending, paused: paused?.paused ?? false, upstreams, serverTime: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
