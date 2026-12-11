// GET /api/items?status= — result rows the user may see (G12), newest first, no paging (FR-06).
import { NextResponse, type NextRequest } from 'next/server';
import { query } from '../../../lib/db';
import { requireApi } from '../../../lib/session';
import { FINAL_STATUSES, visibleUnits } from '../../../lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALL_STATUSES = ['QUEUED', 'PROCESSING', ...FINAL_STATUSES];

export async function GET(req: NextRequest) {
  const auth = await requireApi('results');
  if (auth.res) return auth.res;

  const where: string[] = [];
  const params: unknown[] = [];
  const units = visibleUnits(auth.user);
  if (units !== null) {
    params.push(units);
    where.push(`unit_code = ANY($${params.length})`);
  }
  const status = req.nextUrl.searchParams.get('status')?.toUpperCase();
  if (status && status !== 'ALL') {
    if (!ALL_STATUSES.includes(status)) return NextResponse.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 });
    params.push(status);
    where.push(`status = $${params.length}`);
  }

  const rows = await query(
    `SELECT id, original_filename AS filename, unit_code AS unit, urgent, status, original_status AS "originalStatus",
            seq, attempts, cnt_car AS car, cnt_bus AS bus, cnt_truck AS truck, image_w AS width, image_h AS height,
            x_upstream AS upstream, x_request_id AS "requestId", last_error AS "lastError",
            to_char(submit_date, 'YYYY-MM-DD') AS "submitDate", created_at AS "createdAt", finished_at AS "finishedAt"
       FROM items
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY created_at DESC, enqueue_order DESC`,
    params,
  );
  return NextResponse.json({ items: rows }, { headers: { 'Cache-Control': 'no-store' } });
}
