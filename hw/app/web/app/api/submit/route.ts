// POST /api/submit — multipart files[] + urgent. G1 · G2 · G3 checked on the whole batch before any write,
// then G6 inside one transaction under pg_advisory_xact_lock. A rejected batch saves no row and no file.
import { randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse, type NextRequest } from 'next/server';
import { SUBMIT_LOCK_KEY, withTx } from '../../../lib/db';
import { jsonError, requireApi } from '../../../lib/session';
import { ensureUploadDir, UPLOAD_DIR } from '../../../lib/uploads';
import { checkQueueCap, G2_MAX_BYTES, validateBatchSize, validateImageFile, type ImageInfo } from '../../../lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const truthy = (v: FormDataEntryValue | null) => typeof v === 'string' && ['1', 'true', 'on', 'yes'].includes(v.toLowerCase());

class QueueFull extends Error {
  constructor(public retryAfter: number, message: string) {
    super(message);
  }
}

interface Accepted {
  file: File;
  name: string;
  image: ImageInfo;
  buf: Buffer;
}

export async function POST(req: NextRequest) {
  const auth = await requireApi('submit');
  if (auth.res) return auth.res;
  const user = auth.user;
  if (!user.unitCode) return jsonError(403, 'บัญชีนี้ไม่มีหน่วยงาน');

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError(400, 'ต้องส่งแบบ multipart/form-data', { code: 'G1' });
  }
  const files = [...form.getAll('files'), ...form.getAll('files[]'), ...form.getAll('file')].filter(
    (f): f is File => typeof f !== 'string',
  );
  const urgent = truthy(form.get('urgent'));

  // G1 · G3
  const size = validateBatchSize(files.length, urgent);
  if (!size.ok) return jsonError(400, size.message, { code: size.code });

  // G2 + real width × height, every file before any INSERT
  const accepted: Accepted[] = [];
  for (const file of files) {
    const name = path.basename(file.name || 'image');
    if (file.size > G2_MAX_BYTES) return jsonError(400, `${name}: ไฟล์ใหญ่เกิน 5 MB (5,242,880 ไบต์)`, { code: 'G2', file: name });
    const buf = Buffer.from(await file.arrayBuffer());
    const v = validateImageFile(buf.length, buf);
    if (!v.ok) return jsonError(400, `${name}: ${v.message}`, { code: v.code, file: name });
    accepted.push({ file, name, image: v.image!, buf });
  }

  await ensureUploadDir();
  const batchId = randomUUID();
  const written: string[] = [];
  try {
    const items = await withTx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock($1)', [SUBMIT_LOCK_KEY]);

      // G6 (urgent batches skip the count entirely)
      if (!urgent) {
        const r = await c.query<{ p: number }>(
          `SELECT count(*)::int AS p FROM items WHERE urgent = false AND status IN ('QUEUED','PROCESSING')`,
        );
        const q = checkQueueCap(false, r.rows[0].p, accepted.length);
        if (!q.accept) throw new QueueFull(q.retryAfter, q.message);
      }

      await c.query(
        `INSERT INTO batches (id, unit_code, submitted_by, urgent, item_count, created_at) VALUES ($1, $2, $3, $4, $5, now())`,
        [batchId, user.unitCode, user.id, urgent, accepted.length],
      );
      const base = await c.query<{ n: string }>('SELECT COALESCE(max(enqueue_order), 0)::text AS n FROM items');
      let order = Number(base.rows[0].n);

      const out: { id: string; filename: string; width: number; height: number }[] = [];
      for (const a of accepted) {
        const id = randomUUID();
        const storagePath = path.join(UPLOAD_DIR, `${id}.${a.image.type}`);
        await writeFile(storagePath, a.buf);
        written.push(storagePath);
        order += 1;
        await c.query(
          `INSERT INTO items (id, batch_id, unit_code, submit_date, original_filename, size_bytes, storage_path,
                              image_w, image_h, urgent, enqueue_order, status, attempts, created_at)
           VALUES ($1, $2, $3, (now() AT TIME ZONE 'Asia/Bangkok')::date, $4, $5, $6, $7, $8, $9, $10, 'QUEUED', 0, now())`,
          [id, batchId, user.unitCode, a.name, a.buf.length, storagePath, a.image.width, a.image.height, urgent, order],
        );
        out.push({ id, filename: a.name, width: a.image.width, height: a.image.height });
      }
      return out;
    });
    return NextResponse.json({ ok: true, batchId, urgent, count: items.length, items }, { status: 201 });
  } catch (err) {
    await Promise.all(written.map((p) => unlink(p).catch(() => {})));
    if (err instanceof QueueFull) {
      return jsonError(429, err.message, { code: 'G6', retryAfter: err.retryAfter }, { 'Retry-After': String(err.retryAfter) });
    }
    console.error('[submit] failed', err);
    return jsonError(500, 'บันทึกชุดไม่สำเร็จ');
  }
}
