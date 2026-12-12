// POST /api/items/:id/override {status, reason} — reviewer only (G12) · G8 checks · append-only overrides,
// original_status is never touched.
import { NextResponse, type NextRequest } from 'next/server';
import { withTx } from '../../../../../lib/db';
import { jsonError, requireApi } from '../../../../../lib/session';
import { validateOverride } from '../../../../../lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class Rejected extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApi('override');
  if (auth.res) return auth.res;
  const { id } = await params;
  if (!UUID_RE.test(id)) return jsonError(404, 'ไม่พบรายการ');

  let to = '';
  let reason = '';
  try {
    if ((req.headers.get('content-type') ?? '').includes('application/json')) {
      const b = await req.json();
      to = String(b?.status ?? '');
      reason = String(b?.reason ?? '');
    } else {
      const f = await req.formData();
      to = String(f.get('status') ?? '');
      reason = String(f.get('reason') ?? '');
    }
  } catch {
    return jsonError(400, 'คำขอไม่ถูกต้อง');
  }
  to = to.trim().toUpperCase();

  try {
    const item = await withTx(async (c) => {
      const r = await c.query<{ status: string }>('SELECT status FROM items WHERE id = $1 FOR UPDATE', [id]);
      if (!r.rows[0]) throw new Rejected(404, 'ไม่พบรายการ');
      const from = r.rows[0].status;
      const v = validateOverride(auth.user.role, from, to, reason);
      if (!v.ok) throw new Rejected(v.code === 'G12' ? 403 : 400, v.message, v.code);
      const saved = await c.query<{ edited_at: Date }>(
        `INSERT INTO overrides (item_id, edited_by, status_before, status_after, reason, edited_at)
         VALUES ($1, $2, $3, $4, $5, now()) RETURNING edited_at`,
        [id, auth.user.id, from, to, reason.trim()],
      );
      const u = await c.query(
        `UPDATE items SET status = $2 WHERE id = $1
         RETURNING id, status, original_status AS "originalStatus"`,
        [id, to],
      );
      // G8: the history row (who and when) is part of the answer, not only stored.
      return {
        ...u.rows[0],
        statusBefore: from,
        editedBy: auth.user.username,
        editedAt: new Date(saved.rows[0].edited_at).toISOString(),
        reason: reason.trim(),
      };
    });
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    if (err instanceof Rejected) return jsonError(err.status, err.message, err.code ? { code: err.code } : {});
    console.error('[override] failed', err);
    return jsonError(500, 'บันทึกการแก้ไม่สำเร็จ');
  }
}
