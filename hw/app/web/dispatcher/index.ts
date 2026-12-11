// RoadCount Outbox Dispatcher (DESIGN.md §3 · §5 · §6): G4 4:1 claim order · G5 retry ≤ 3 sends · upstream_stats.
// Runs inside the web process. Every rule decision comes from lib/rules.ts (pickNext · shouldRetry ·
// withinTimeout · evaluateStatus · readImageSize); this file only moves rows and bytes.
// No `pg` import on purpose: the caller passes its Pool, so this file also runs under
// `node --experimental-strip-types` with any pg-compatible pool.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { evaluateStatus, pickNext, readImageSize, shouldRetry, withinTimeout, G5_TIMEOUT_MS } from '../lib/rules';

// ---------------------------------------------------------------- types

export interface QueryResultLike {
  rows: any[];
  rowCount: number | null;
}
export interface Queryable {
  query(text: string, params?: any[]): Promise<QueryResultLike>;
}
export interface PoolClientLike extends Queryable {
  release(err?: Error | boolean): void;
}
export interface PoolLike extends Queryable {
  connect(): Promise<PoolClientLike>;
}

export interface DispatcherOptions {
  pool: PoolLike;
  aiBaseUrl?: string;
  aiApiKey?: string;
  aiMode?: string;
  /** Directory that relative `items.storage_path` values are resolved against. */
  uploadDir?: string;
  workers?: number;
  idleMs?: number;
  log?: (msg: string, err?: unknown) => void;
}

export interface ClaimedItem {
  id: string;
  original_filename: string;
  storage_path: string;
  image_w: number | null;
  image_h: number | null;
  urgent: boolean;
  seq: number;
}

export interface Box {
  cls: 'car' | 'bus' | 'truck';
  conf: number;
  xyxy: [number, number, number, number];
}
export interface Answer {
  car: number;
  bus: number;
  truck: number;
}

export type SendResult =
  | { ok: true; httpStatus: 200; answer: Answer; boxes: Box[]; xUpstream: string | null; xRequestId: string | null; latencyMs: number }
  | { ok: false; httpStatus: number | null; error: string; xUpstream: string | null; xRequestId: string | null; latencyMs: number };

// ---------------------------------------------------------------- constants

export const WORKERS = 4;
export const IDLE_MS = 100;
/**
 * The abort timer fires this long after 60 s, so a reply that finishes at exactly 60 s is not cut off.
 * The G5 verdict always uses the real, unrounded elapsed time (`withinTimeout(rawMs)`). The slack never extends the deadline.
 */
export const TIMEOUT_SLACK_MS = 500;
export const MOCK_UPSTREAMS: Readonly<Record<string, string>> = { '8101': 'mock-ai-0', '8201': 'mock-ai-1' };
const UPSTREAM_REGISTER_EVERY_MS = 5_000;
const CLASSES = new Set(['car', 'bus', 'truck']);

// ---------------------------------------------------------------- db helpers

async function tx<T>(pool: PoolLike, fn: (c: PoolClientLike) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

export async function ensureDispatcherState(db: Queryable): Promise<void> {
  await db.query(
    `INSERT INTO dispatcher_state (id, paused, consecutive_urgent, next_seq)
     VALUES (1, false, 0, 0) ON CONFLICT (id) DO NOTHING`,
  );
}

/** Used by POST /api/test/dispatcher. */
export async function setPaused(db: Queryable, paused: boolean): Promise<void> {
  await ensureDispatcherState(db);
  await db.query('UPDATE dispatcher_state SET paused = $1 WHERE id = 1', [paused]);
}

/** Mock mode shows both upstream rows from the start (DESIGN §6). Safe to call after /api/test/reset. */
export async function registerUpstreams(db: Queryable, aiMode = process.env.AI_MODE ?? 'mock'): Promise<void> {
  if (aiMode !== 'mock') return;
  await db.query(
    `INSERT INTO upstream_stats (upstream, response_count)
     SELECT unnest($1::text[]), 0 ON CONFLICT (upstream) DO NOTHING`,
    [Object.values(MOCK_UPSTREAMS)],
  );
}

/** Items left PROCESSING by a crashed process go back to the queue (they get a fresh seq). */
export async function requeueOrphans(db: Queryable): Promise<number> {
  const r = await db.query(
    `UPDATE items SET status = 'QUEUED', seq = NULL, attempts = 0 WHERE status = 'PROCESSING'`,
  );
  return r.rowCount ?? 0;
}

// ---------------------------------------------------------------- G4 claim

/**
 * One atomic claim (DESIGN §6 G4): lock the dispatcher_state row, decide urgent/normal with
 * rules.pickNext, take the oldest item of that group, assign seq = next_seq + 1, set PROCESSING
 * with attempts = 1, then COMMIT. The HTTP send happens outside this transaction.
 * Returns null when paused or nothing is queued.
 */
export async function claimNext(pool: PoolLike): Promise<ClaimedItem | null> {
  return tx(pool, async (c) => {
    const st = await c.query(
      'SELECT paused, consecutive_urgent, next_seq FROM dispatcher_state WHERE id = 1 FOR UPDATE',
    );
    const state = st.rows[0];
    if (!state) {
      await ensureDispatcherState(c); // row missing (fresh DB): create it, claim on the next loop
      return null;
    }
    if (state.paused) return null;

    const w = await c.query(
      `SELECT EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND urgent) AS urgent_waiting,
              EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND NOT urgent) AS normal_waiting`,
    );
    const decision = pickNext({
      urgentWaiting: w.rows[0].urgent_waiting,
      normalWaiting: w.rows[0].normal_waiting,
      consecutiveUrgent: Number(state.consecutive_urgent),
    });
    if (!decision.pick) return null;

    const it = await c.query(
      `SELECT id FROM items WHERE status = 'QUEUED' AND urgent = $1
       ORDER BY created_at, enqueue_order LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [decision.pick === 'urgent'],
    );
    if (!it.rows[0]) return null;

    const seq = Number(state.next_seq) + 1;
    const upd = await c.query(
      `UPDATE items SET status = 'PROCESSING', seq = $2, attempts = 1 WHERE id = $1
       RETURNING id, original_filename, storage_path, image_w, image_h, urgent, seq`,
      [it.rows[0].id, seq],
    );
    await c.query('UPDATE dispatcher_state SET consecutive_urgent = $1, next_seq = $2 WHERE id = 1', [
      decision.consecutiveUrgent,
      seq,
    ]);
    return upd.rows[0] as ClaimedItem;
  });
}

// ---------------------------------------------------------------- HTTP send (DESIGN §5)

function mimeOf(filename: string): string {
  return /\.png$/i.test(filename) ? 'image/png' : 'image/jpeg';
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

/** Validates a 200 body. Anything unusable throws, which G5 counts as a failed send. */
export function parseDetectBody(body: unknown): { answer: Answer; boxes: Box[] } {
  const b = body as { answer?: Record<string, unknown>; raw?: { boxes?: unknown } } | null;
  const a = b?.answer;
  if (!a || !isCount(a.car) || !isCount(a.bus) || !isCount(a.truck)) throw new Error('bad answer');
  const raw = b?.raw?.boxes;
  if (raw !== undefined && !Array.isArray(raw)) throw new Error('bad raw.boxes');
  const boxes: Box[] = [];
  for (const x of (raw as unknown[] | undefined) ?? []) {
    const bx = x as { cls?: unknown; conf?: unknown; xyxy?: unknown };
    if (typeof bx?.cls !== 'string' || !CLASSES.has(bx.cls)) continue;
    if (typeof bx.conf !== 'number' || !Number.isFinite(bx.conf)) continue;
    if (!Array.isArray(bx.xyxy) || bx.xyxy.length !== 4 || !bx.xyxy.every((n) => Number.isFinite(n))) continue;
    const [x1, y1, x2, y2] = bx.xyxy.map((n: number) => Math.round(n));
    boxes.push({ cls: bx.cls as Box['cls'], conf: Math.round(bx.conf * 10_000) / 10_000, xyxy: [x1, y1, x2, y2] });
  }
  return { answer: { car: a.car, bus: a.bus, truck: a.truck }, boxes };
}

/** One POST /v1/detect. Never throws: every failure mode (non-200, > 60 s, network, bad JSON) is a result. */
export async function sendDetect(args: {
  baseUrl: string;
  apiKey: string;
  itemId: string;
  attempt: number;
  filename: string;
  bytes: Uint8Array;
  /** Clock in ms. Tests pass a fake one to check the 59/60/61 s cases of G5 without waiting. */
  now?: () => number;
}): Promise<SendResult> {
  const now = args.now ?? (() => performance.now());
  const t0 = now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), G5_TIMEOUT_MS + TIMEOUT_SLACK_MS);
  let httpStatus: number | null = null;
  let xUpstream: string | null = null;
  let xRequestId: string | null = null;
  const elapsed = () => Math.round(now() - t0);
  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(args.bytes)], { type: mimeOf(args.filename) }), args.filename);
    const res = await fetch(`${args.baseUrl.replace(/\/+$/, '')}/v1/detect`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        'X-Attempt': String(args.attempt),
        'X-Item-Id': args.itemId,
      },
      body: form,
      signal: ctl.signal,
    });
    httpStatus = res.status;
    xUpstream = res.headers.get('x-upstream');
    xRequestId = res.headers.get('x-request-id');
    const text = await res.text(); // body read stays under the same abort timer
    const rawMs = now() - t0;
    const latencyMs = Math.round(rawMs);
    if (!withinTimeout(rawMs)) {
      return { ok: false, httpStatus, error: `timeout ${latencyMs} ms`, xUpstream, xRequestId, latencyMs };
    }
    if (res.status !== 200) {
      return { ok: false, httpStatus, error: `HTTP ${res.status}`, xUpstream, xRequestId, latencyMs };
    }
    let parsed: { answer: Answer; boxes: Box[] };
    try {
      parsed = parseDetectBody(JSON.parse(text));
    } catch (e) {
      return { ok: false, httpStatus, error: `malformed JSON: ${(e as Error).message}`, xUpstream, xRequestId, latencyMs };
    }
    return { ok: true, httpStatus: 200, ...parsed, xUpstream, xRequestId, latencyMs };
  } catch (e) {
    const latencyMs = elapsed();
    const error = ctl.signal.aborted ? `timeout ${latencyMs} ms` : `network: ${(e as Error).message}`;
    return { ok: false, httpStatus, error, xUpstream, xRequestId, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- upstream_stats

/** Mock-mode name for an address (`172.18.0.4:8201` → `mock-ai-1`); GPU mode keeps `127.0.0.1:8201`. */
export function upstreamName(addr: string, aiMode = process.env.AI_MODE ?? 'mock'): string {
  const a = addr.trim();
  if (aiMode !== 'mock') return a;
  const port = /:(\d+)$/.exec(a)?.[1];
  return (port && MOCK_UPSTREAMS[port]) || a;
}

/** `"a:8201, b:8101"` (failover) and `"a:8201 : b:8101"` (internal redirect) → addresses in try order. */
export function splitUpstreams(x: string): string[] {
  return x
    .split(/,|\s:\s/)
    .map((s) => s.trim())
    .filter((s) => s && s !== '-');
}

/**
 * NGINX `$upstream_addr` lists every upstream tried (`a:8201, b:8101` after a failover).
 * Earlier entries failed (fail time only). The last one answered: it gets a count and ok/fail by status,
 * except 502/503/504, which NGINX itself generates when the last upstream did not answer.
 */
export async function recordUpstream(db: Queryable, xUpstream: string | null, httpStatus: number | null, aiMode?: string) {
  if (!xUpstream || httpStatus === null) return;
  const names = splitUpstreams(xUpstream).map((a) => upstreamName(a, aiMode));
  if (!names.length) return;
  const last = names[names.length - 1];
  const nginxGenerated = httpStatus === 502 || httpStatus === 503 || httpStatus === 504;
  const failed = new Set(nginxGenerated ? names : names.slice(0, -1));
  if (!nginxGenerated) failed.delete(last);
  for (const n of failed) {
    await db.query(
      `INSERT INTO upstream_stats (upstream, response_count, last_fail_at) VALUES ($1, 0, now())
       ON CONFLICT (upstream) DO UPDATE SET last_fail_at = now()`,
      [n],
    );
  }
  if (nginxGenerated) return;
  const ok = httpStatus === 200;
  await db.query(
    `INSERT INTO upstream_stats (upstream, response_count, last_response_at, last_ok_at, last_fail_at)
     VALUES ($1, 1, now(), CASE WHEN $2 THEN now() END, CASE WHEN $2 THEN NULL ELSE now() END)
     ON CONFLICT (upstream) DO UPDATE SET
       response_count = upstream_stats.response_count + 1,
       last_response_at = now(),
       last_ok_at = CASE WHEN $2 THEN now() ELSE upstream_stats.last_ok_at END,
       last_fail_at = CASE WHEN $2 THEN upstream_stats.last_fail_at ELSE now() END`,
    [last, ok],
  );
}

// ---------------------------------------------------------------- G5 send loop + persistence

function lastAddr(x: string | null): string | null {
  const parts = x ? splitUpstreams(x) : [];
  return parts.length ? parts[parts.length - 1] : x;
}

/**
 * Writes one attempt. The item must still be PROCESSING (a /api/test/reset in between deletes it;
 * then nothing is written, so stale replies never leak into a fresh run).
 * Returns false when the item is gone.
 */
async function saveAttempt(
  pool: PoolLike,
  item: ClaimedItem,
  attemptNo: number,
  r: SendResult,
  final: { status: string; answer?: Answer; boxes?: Box[] } | { retry: true },
  aiMode: string,
): Promise<boolean> {
  return tx(pool, async (c) => {
    const lock = await c.query(`SELECT 1 FROM items WHERE id = $1 AND status = 'PROCESSING' FOR UPDATE`, [item.id]);
    if (!lock.rows[0]) return false;
    await c.query(
      `INSERT INTO attempts (item_id, attempt_no, http_status, x_upstream, x_request_id, latency_ms, at)
       VALUES ($1, $2, $3, $4, $5, $6, now())`,
      [item.id, attemptNo, r.httpStatus, r.xUpstream, r.xRequestId, r.latencyMs],
    );
    await recordUpstream(c, r.xUpstream, r.httpStatus, aiMode);
    const xUp = lastAddr(r.xUpstream);
    const err = r.ok ? null : r.error;
    if ('retry' in final) {
      // G5: same seq, next X-Attempt; not a new G4 pick.
      await c.query('UPDATE items SET attempts = $2, x_upstream = $3, x_request_id = $4, last_error = $5 WHERE id = $1', [
        item.id,
        attemptNo + 1,
        xUp,
        r.xRequestId,
        err,
      ]);
      return true;
    }
    const a = final.answer;
    await c.query(
      `UPDATE items SET status = $2, original_status = COALESCE(original_status, $2), attempts = $3,
         cnt_car = $4, cnt_bus = $5, cnt_truck = $6, x_upstream = $7, x_request_id = $8,
         last_error = $9, finished_at = now()
       WHERE id = $1`,
      [item.id, final.status, attemptNo, a?.car ?? null, a?.bus ?? null, a?.truck ?? null, xUp, r.xRequestId, err],
    );
    const boxes = final.boxes ?? [];
    await c.query('DELETE FROM detections WHERE item_id = $1', [item.id]);
    if (boxes.length) {
      await c.query(
        `INSERT INTO detections (item_id, cls, conf, x1, y1, x2, y2)
         SELECT $1, * FROM unnest($2::text[], $3::numeric[], $4::int[], $5::int[], $6::int[], $7::int[])`,
        [
          item.id,
          boxes.map((b) => b.cls),
          boxes.map((b) => b.conf),
          boxes.map((b) => b.xyxy[0]),
          boxes.map((b) => b.xyxy[1]),
          boxes.map((b) => b.xyxy[2]),
          boxes.map((b) => b.xyxy[3]),
        ],
      );
    }
    return true;
  });
}

interface Config {
  pool: PoolLike;
  baseUrl: string;
  apiKey: string;
  aiMode: string;
  uploadDir: string;
}

/** Sends a claimed item until success or the 3rd failed send (G5), then stores the final status. */
export async function processItem(cfg: Config, item: ClaimedItem): Promise<string | null> {
  let bytes: Uint8Array | null = null;
  let readError = '';
  try {
    bytes = await readFile(path.resolve(cfg.uploadDir, item.storage_path));
  } catch (e) {
    readError = `file: ${(e as Error).message}`;
  }
  // R4 uses the size read from the real file at submit time; fall back to the header bytes, never the model.
  let width = item.image_w;
  let height = item.image_h;
  if ((width == null || height == null) && bytes) {
    const info = readImageSize(bytes);
    if (info) ({ width, height } = info);
  }

  for (let attempt = 1; ; attempt++) {
    const r: SendResult = bytes
      ? await sendDetect({
          baseUrl: cfg.baseUrl,
          apiKey: cfg.apiKey,
          itemId: item.id,
          attempt,
          filename: item.original_filename,
          bytes,
        })
      : { ok: false, httpStatus: null, error: readError, xUpstream: null, xRequestId: null, latencyMs: 0 };

    if (r.ok && width != null && height != null) {
      const status = evaluateStatus({ ...r.answer, width, height });
      return (await saveAttempt(cfg.pool, item, attempt, r, { status, answer: r.answer, boxes: r.boxes }, cfg.aiMode))
        ? status
        : null;
    }
    const failed: SendResult = r.ok ? { ...r, ok: false, error: 'image size unreadable' } : r;
    if (!shouldRetry(attempt)) {
      return (await saveAttempt(cfg.pool, item, attempt, failed, { status: 'ERROR' }, cfg.aiMode)) ? 'ERROR' : null;
    }
    if (!(await saveAttempt(cfg.pool, item, attempt, failed, { retry: true }, cfg.aiMode))) return null;
    await sleep(100 * attempt);
  }
}

// ---------------------------------------------------------------- worker pool

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface DispatcherHandle {
  stop(): Promise<void>;
}

export function startDispatcher(opts: DispatcherOptions): DispatcherHandle {
  const cfg: Config = {
    pool: opts.pool,
    baseUrl: opts.aiBaseUrl ?? process.env.AI_BASE_URL ?? 'http://nginx:8080',
    apiKey: opts.aiApiKey ?? process.env.AI_API_KEY ?? '',
    aiMode: opts.aiMode ?? process.env.AI_MODE ?? 'mock',
    uploadDir: opts.uploadDir ?? process.env.UPLOAD_DIR ?? '/data/uploads',
  };
  const idleMs = opts.idleMs ?? IDLE_MS;
  const log = opts.log ?? ((m: string, e?: unknown) => console.error(`[dispatcher] ${m}`, e ?? ''));
  let running = true;
  let lastRegister = 0;

  // Startup retries until the DB answers (the web container may start before migrations finish).
  const ready = (async () => {
    while (running) {
      try {
        await ensureDispatcherState(cfg.pool);
        await registerUpstreams(cfg.pool, cfg.aiMode);
        const n = await requeueOrphans(cfg.pool);
        if (n) log(`requeued ${n} orphaned PROCESSING item(s)`);
        return;
      } catch (e) {
        log('startup failed, retrying', e);
        await sleep(1_000);
      }
    }
  })();

  async function worker(): Promise<void> {
    await ready;
    while (running) {
      try {
        const item = await claimNext(cfg.pool);
        if (!item) {
          // Idle: re-register the mock upstream rows (a test reset wipes upstream_stats).
          if (Date.now() - lastRegister > UPSTREAM_REGISTER_EVERY_MS) {
            lastRegister = Date.now();
            await registerUpstreams(cfg.pool, cfg.aiMode);
          }
          await sleep(idleMs);
          continue;
        }
        await processItem(cfg, item);
      } catch (e) {
        log('worker error', e);
        await sleep(1_000);
      }
    }
  }

  const loops = Array.from({ length: opts.workers ?? WORKERS }, () => worker());
  return {
    async stop() {
      running = false;
      await Promise.allSettled(loops);
    },
  };
}

/** One dispatcher per process, also across Next.js dev hot reloads. */
export function ensureDispatcher(opts: DispatcherOptions): DispatcherHandle {
  const g = globalThis as { __roadcountDispatcher?: DispatcherHandle };
  return (g.__roadcountDispatcher ??= startDispatcher(opts));
}
