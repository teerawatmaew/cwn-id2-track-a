// POST /api/test/reset — wipes items, batches, detections, overrides, attempts, upstream counters and uploads.
// Users and sessions stay; dispatcher_state → paused=false, consecutive_urgent=0, next_seq=0.
import { NextResponse } from 'next/server';
import { SUBMIT_LOCK_KEY, withTx } from '../../../../lib/db';
import { testApiDenied } from '../../../../lib/test-api';
import { clearUploads } from '../../../../lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const denied = testApiDenied(req);
  if (denied) return denied;

  await withTx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1)', [SUBMIT_LOCK_KEY]);
    // Same lock order as the Dispatcher claim (dispatcher_state row first, then items):
    // taking TRUNCATE's lock on items first deadlocked against a claim holding this row.
    await c.query('SELECT 1 FROM dispatcher_state WHERE id = 1 FOR UPDATE');
    await c.query('TRUNCATE detections, overrides, attempts, items, batches');
    if ((process.env.AI_MODE ?? 'mock') === 'mock') {
      // Pre-registered upstream rows (mock-ai-0 / mock-ai-1) keep existing so telemetry still lists them.
      await c.query(
        `UPDATE upstream_stats SET response_count = 0, last_response_at = NULL, last_ok_at = NULL, last_fail_at = NULL`,
      );
    } else {
      // GPU mode: drop every row; a row comes back when that upstream answers, so no idle 0-count row shows `down`.
      await c.query('DELETE FROM upstream_stats');
    }
    await c.query(
      `INSERT INTO dispatcher_state (id, paused, consecutive_urgent, next_seq) VALUES (1, false, 0, 0)
       ON CONFLICT (id) DO UPDATE SET paused = false, consecutive_urgent = 0, next_seq = 0`,
    );
  });
  await clearUploads();
  return NextResponse.json({ ok: true });
}
