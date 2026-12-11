// Dispatcher tests · docs/TEST-DATA.md G4 (4:1 order) · G4 (no normal waiting) · G5 (ok/fail2/poison) · G5 (59/60/61 s).
// Unit part runs anywhere. Integration part needs PostgreSQL (DATABASE_URL); it works in its own schema and drops it after.
// Run (from web/):
//   node --experimental-strip-types --import ./dispatcher/test-hooks.mjs --test dispatcher/dispatcher.test.mts
//   DATABASE_URL=postgres://user:pw@localhost:5432/db node --experimental-strip-types --import ./dispatcher/test-hooks.mjs --test dispatcher/dispatcher.test.mts
// (.mts keeps this file out of the Next.js type-check, which only includes **/*.ts)
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from './index.ts';
import { parseMockFilename, G5_TIMEOUT_MS } from '../lib/rules.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const API_KEY = 'hw-test-dispatcher-key';

// ---------------------------------------------------------------- fake upstream (mock-ai contract, DESIGN §7 part 3)

interface Seen {
  filename: string;
  attempt: string | undefined;
  itemId: string | undefined;
  auth: string | undefined;
  contentType: string | undefined;
}

/** Mock-ai behaviour behind a fake NGINX: poison → 500 · fail2 → 500 on X-Attempt 1–2 · badjson → 200 with junk. */
function startFakeAi(delayMs = 15): Promise<{ url: string; seen: Seen[]; close: () => Promise<void> }> {
  const seen: Seen[] = [];
  let rr = 0;
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('latin1');
      const filename = /filename="([^"]*)"/.exec(body)?.[1] ?? '';
      const attempt = req.headers['x-attempt'] as string | undefined;
      seen.push({
        filename,
        attempt,
        itemId: req.headers['x-item-id'] as string | undefined,
        auth: req.headers.authorization,
        contentType: req.headers['content-type'],
      });
      const port = rr++ % 2 ? 8201 : 8101;
      const headers = {
        'content-type': 'application/json',
        'x-upstream': `172.18.0.${port === 8101 ? 4 : 5}:${port}`,
        'x-request-id': randomBytes(16).toString('hex'),
      };
      setTimeout(() => {
        const base = filename.replace(/\.[^.]*$/, '');
        if (req.headers.authorization !== `Bearer ${API_KEY}`) {
          res.writeHead(401, headers).end('{"error":"unauthorized"}');
        } else if (/poison/i.test(base) || (/fail2/.test(base) && attempt !== '3')) {
          res.writeHead(500, headers).end('{"error":"mock failure"}');
        } else if (/badjson/.test(base)) {
          res.writeHead(200, headers).end('{"answer": {"car": 1, "bus"');
        } else {
          const answer = parseMockFilename(filename);
          const boxes = (['car', 'bus', 'truck'] as const).flatMap((cls) =>
            Array.from({ length: answer[cls] }, (_, i) => ({ cls, conf: 0.9, xyxy: [i, i, i + 10, i + 10] })),
          );
          res.writeHead(200, headers).end(JSON.stringify({ server: 'fake', raw: { boxes, conf_threshold: 0.25 }, answer }));
        }
      }, delayMs);
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${port}`,
        seen,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    }),
  );
}

/** Minimal PNG header (signature + IHDR); enough for readImageSize. */
function png(width: number, height: number): Uint8Array {
  const b = Buffer.alloc(33);
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(b, 0);
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
}

/** Fake clock: first call = 0, every later call = elapsedMs. */
const fakeClock = (elapsedMs: number) => {
  let calls = 0;
  return () => (calls++ === 0 ? 0 : elapsedMs);
};

// ---------------------------------------------------------------- unit: HTTP contract · G5 · upstream_stats

describe('sendDetect (DESIGN §5 contract)', () => {
  let ai: Awaited<ReturnType<typeof startFakeAi>>;
  before(async () => (ai = await startFakeAi(0)));
  after(() => ai.close());

  const send = (filename: string, extra: Partial<Parameters<typeof D.sendDetect>[0]> = {}) =>
    D.sendDetect({ baseUrl: ai.url, apiKey: API_KEY, itemId: 'item-1', attempt: 2, filename, bytes: png(640, 480), ...extra });

  it('posts multipart field "file" with the original filename, Bearer key, X-Item-Id and X-Attempt', async () => {
    const r = await send('c12_b1_t3.jpg');
    assert.equal(r.ok, true);
    const s = ai.seen.at(-1)!;
    assert.equal(s.filename, 'c12_b1_t3.jpg');
    assert.equal(s.attempt, '2');
    assert.equal(s.itemId, 'item-1');
    assert.equal(s.auth, `Bearer ${API_KEY}`);
    assert.match(s.contentType ?? '', /^multipart\/form-data; boundary=/);
    if (!r.ok) return;
    assert.deepEqual(r.answer, { car: 12, bus: 1, truck: 3 });
    assert.equal(r.boxes.length, 16);
    assert.match(r.xUpstream ?? '', /^172\.18\.0\.\d:8[12]01$/);
    assert.match(r.xRequestId ?? '', /^[0-9a-f]{32}$/);
  });

  it('non-200 is a failed send that still carries X-Upstream (for upstream_stats)', async () => {
    const r = await send('c5_b0_t0_poison.jpg');
    assert.equal(r.ok, false);
    assert.equal(r.httpStatus, 500);
    assert.ok(r.xUpstream);
  });

  it('malformed JSON on HTTP 200 is a failed send (G5)', async () => {
    const r = await send('c1_b0_t0_badjson.jpg');
    assert.equal(r.ok, false);
    assert.equal(r.httpStatus, 200);
    assert.match(r.ok ? '' : r.error, /malformed JSON/);
  });

  it('connection refused is a failed send, not a throw', async () => {
    const r = await D.sendDetect({ baseUrl: 'http://127.0.0.1:1', apiKey: API_KEY, itemId: 'x', attempt: 1, filename: 'a.jpg', bytes: png(640, 480) });
    assert.equal(r.ok, false);
    assert.equal(r.httpStatus, null);
  });

  // TEST-DATA G5 (เวลา): upstream that answers after 59 · 60 · 61 s
  for (const [sec, ok] of [[59, true], [60, true], [61, false]] as const) {
    it(`G5 time: reply after ${sec} s → ${ok ? 'success' : 'failed send'}`, async () => {
      const r = await send('c1_b0_t0.jpg', { now: fakeClock(sec * 1000) });
      assert.equal(r.ok, ok);
      assert.equal(r.latencyMs, sec * 1000);
      if (!r.ok) assert.match(r.error, /timeout/);
    });
  }

  it('G5 time: 60 000 ms + 1 ms already fails', async () => {
    const r = await send('c1_b0_t0.jpg', { now: fakeClock(G5_TIMEOUT_MS + 1) });
    assert.equal(r.ok, false);
  });

  it('the abort timer itself is 60 s (+ slack), never shorter', () => {
    assert.equal(G5_TIMEOUT_MS, 60_000);
    assert.ok(D.TIMEOUT_SLACK_MS >= 0 && D.TIMEOUT_SLACK_MS < 1_000);
  });
});

describe('parseDetectBody', () => {
  it('accepts the DESIGN §5 example and rounds conf/xyxy', () => {
    const r = D.parseDetectBody({
      raw: { boxes: [{ cls: 'car', conf: 0.91344, xyxy: [12.4, 40, 118, 96.6] }, { cls: 'person', conf: 0.9, xyxy: [0, 0, 1, 1] }] },
      answer: { car: 1, bus: 0, truck: 0 },
    });
    assert.deepEqual(r.answer, { car: 1, bus: 0, truck: 0 });
    assert.deepEqual(r.boxes, [{ cls: 'car', conf: 0.9134, xyxy: [12, 40, 118, 97] }]);
  });
  for (const bad of [null, {}, { answer: { car: 1, bus: 0 } }, { answer: { car: -1, bus: 0, truck: 0 } }, { answer: { car: 1.5, bus: 0, truck: 0 } }, { answer: { car: '1', bus: 0, truck: 0 } }, { answer: { car: 1, bus: 0, truck: 0 }, raw: { boxes: 'x' } }]) {
    it(`rejects ${JSON.stringify(bad)}`, () => assert.throws(() => D.parseDetectBody(bad)));
  }
});

describe('upstream naming and stats', () => {
  it('maps mock ports to mock-ai-0 / mock-ai-1; GPU mode keeps the address', () => {
    assert.equal(D.upstreamName('172.18.0.4:8101', 'mock'), 'mock-ai-0');
    assert.equal(D.upstreamName('172.18.0.5:8201', 'mock'), 'mock-ai-1');
    assert.equal(D.upstreamName('127.0.0.1:8203', 'gpu'), '127.0.0.1:8203');
  });
  it('splits failover lists', () => {
    assert.deepEqual(D.splitUpstreams('127.0.0.1:8201, 127.0.0.1:8101'), ['127.0.0.1:8201', '127.0.0.1:8101']);
    assert.deepEqual(D.splitUpstreams('a:1 : b:2'), ['a:1', 'b:2']);
  });
  it('counts the answering upstream (also on 500) and marks earlier failover hops as failed', async () => {
    const calls: { sql: string; params?: any[] }[] = [];
    const db = { query: async (sql: string, params?: any[]) => (calls.push({ sql, params }), { rows: [], rowCount: 0 }) };
    await D.recordUpstream(db, '127.0.0.1:8201, 127.0.0.1:8101', 500, 'gpu');
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0].params, ['127.0.0.1:8201']); // fail only
    assert.deepEqual(calls[1].params, ['127.0.0.1:8101', false]); // response_count + 1, failed
    calls.length = 0;
    await D.recordUpstream(db, '127.0.0.1:8201', 502, 'gpu'); // NGINX-generated: no response counted
    assert.equal(calls.length, 1);
    assert.doesNotMatch(calls[0].sql, /response_count \+ 1/);
  });
});

// ---------------------------------------------------------------- integration: PostgreSQL + 4 workers

const DATABASE_URL = process.env.DATABASE_URL;

describe('Dispatcher integration (PostgreSQL)', { skip: DATABASE_URL ? false : 'DATABASE_URL not set' }, () => {
  const schema = `b05_test_${process.pid}`;
  let pool: any;
  let ai: Awaited<ReturnType<typeof startFakeAi>>;
  let uploadDir: string;
  let enqueue = 0;
  let disp: D.DispatcherHandle | null = null;

  before(async () => {
    const { default: pg } = await import('pg');
    const admin = new pg.Client({ connectionString: DATABASE_URL });
    await admin.connect();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE; CREATE SCHEMA ${schema}`);
    await admin.end();
    pool = new pg.Pool({ connectionString: DATABASE_URL, max: 8, options: `-c search_path=${schema}` });
    await pool.query(await readFile(path.join(HERE, '../db/schema.sql'), 'utf8'));
    await pool.query(`INSERT INTO units (code, name) VALUES ('U1', 'unit 1')`);
    await pool.query(`INSERT INTO users (id, username, password_hash, role, unit_code) VALUES (1, 'staff1', 'x', 'staff', 'U1')`);
    await pool.query(`INSERT INTO upstream_stats (upstream) VALUES ('mock-ai-0'), ('mock-ai-1')`);
    ai = await startFakeAi(15);
    uploadDir = await mkdtemp(path.join(HERE, '.test-uploads-'));
  });

  after(async () => {
    await disp?.stop();
    await ai?.close();
    if (pool) {
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await pool.end();
    }
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await disp?.stop();
    disp = null;
    ai.seen.length = 0;
    await pool.query('TRUNCATE detections, overrides, attempts, items, batches');
    await pool.query(`UPDATE upstream_stats SET response_count = 0, last_response_at = NULL, last_ok_at = NULL, last_fail_at = NULL`);
    // same statement as POST /api/test/dispatcher {"paused": true}
    await pool.query(
      `INSERT INTO dispatcher_state (id, paused, consecutive_urgent, next_seq) VALUES (1, true, 0, 0)
       ON CONFLICT (id) DO UPDATE SET paused = true, consecutive_urgent = 0, next_seq = 0`,
    );
  });

  /** One batch = one transaction, like POST /api/submit. */
  async function submit(names: string[], urgent: boolean, size: [number, number] = [640, 480]) {
    const batchId = randomUUID();
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query(`INSERT INTO batches (id, unit_code, submitted_by, urgent, item_count) VALUES ($1, 'U1', 1, $2, $3)`, [batchId, urgent, names.length]);
      for (const name of names) {
        const id = randomUUID();
        const rel = `${id}.png`;
        await writeFile(path.join(uploadDir, rel), png(...size));
        await c.query(
          `INSERT INTO items (id, batch_id, unit_code, submit_date, original_filename, size_bytes, storage_path,
                              image_w, image_h, urgent, enqueue_order, status)
           VALUES ($1, $2, 'U1', current_date, $3, 33, $4, $5, $6, $7, $8, 'QUEUED')`,
          [id, batchId, name, rel, size[0], size[1], urgent, ++enqueue],
        );
      }
      await c.query('COMMIT');
    } finally {
      c.release();
    }
    await new Promise((r) => setTimeout(r, 5)); // distinct created_at per batch
  }

  function start() {
    disp = D.startDispatcher({ pool, aiBaseUrl: ai.url, aiApiKey: API_KEY, aiMode: 'mock', uploadDir, idleMs: 20, log: () => {} });
  }

  async function waitDone(timeoutMs = 20_000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const r = await pool.query(`SELECT count(*)::int AS n FROM items WHERE status IN ('QUEUED','PROCESSING')`);
      if (r.rows[0].n === 0) return;
      await new Promise((res) => setTimeout(res, 50));
    }
    throw new Error('dispatcher did not finish');
  }

  const bySeq = async () =>
    (await pool.query(`SELECT original_filename AS f, seq, urgent FROM items ORDER BY seq`)).rows.map((r: any) =>
      r.f.replace(/\.[^.]*$/, '').replace(/^c5_b0_t0_/, ''),
    );

  it('paused: nothing is claimed while dispatcher_state.paused = true', async () => {
    await submit(['c5_b0_t0_p1.jpg'], false);
    start();
    await new Promise((r) => setTimeout(r, 400));
    const r = await pool.query(`SELECT status, seq FROM items`);
    assert.deepEqual(r.rows, [{ status: 'QUEUED', seq: null }]);
    assert.equal(ai.seen.length, 0);
    await D.setPaused(pool, false);
    await waitDone();
    assert.equal((await pool.query(`SELECT status FROM items`)).rows[0].status, 'OK');
  });

  it('G4: normal 10 → urgent 5 → urgent 5 → resume gives the 4:1 order from TEST-DATA', async () => {
    await submit(Array.from({ length: 10 }, (_, i) => `c5_b0_t0_n${String(i + 1).padStart(2, '0')}.jpg`), false);
    await submit(Array.from({ length: 5 }, (_, i) => `c5_b0_t0_u${String(i + 1).padStart(2, '0')}.jpg`), true);
    await submit(Array.from({ length: 5 }, (_, i) => `c5_b0_t0_u${String(i + 6).padStart(2, '0')}.jpg`), true);
    start();
    await D.setPaused(pool, false);
    await waitDone();
    const order = await bySeq();
    assert.deepEqual(order, [
      'u01', 'u02', 'u03', 'u04', 'n01', 'u05', 'u06', 'u07', 'u08', 'n02', 'u09', 'u10',
      'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 'n09', 'n10',
    ]);
    const seqs = (await pool.query(`SELECT seq FROM items ORDER BY seq`)).rows.map((r: any) => r.seq);
    assert.deepEqual(seqs, Array.from({ length: 20 }, (_, i) => i + 1));
    // never more than 4 urgent in a row while a normal item waits
    let run = 0;
    for (const f of order.slice(0, 12)) {
      run = f.startsWith('u') ? run + 1 : 0;
      assert.ok(run <= 4);
    }
    const st = await pool.query(`SELECT next_seq FROM dispatcher_state`);
    assert.equal(st.rows[0].next_seq, 20);
    const statuses = await pool.query(`SELECT DISTINCT status, attempts FROM items`);
    assert.deepEqual(statuses.rows, [{ status: 'OK', attempts: 1 }]);
  });

  it('G4 (no normal waiting): urgent 5 + urgent 5 → seq 1–10 all urgent in arrival order', async () => {
    await submit(Array.from({ length: 5 }, (_, i) => `c5_b0_t0_u${String(i + 1).padStart(2, '0')}.jpg`), true);
    await submit(Array.from({ length: 5 }, (_, i) => `c5_b0_t0_u${String(i + 6).padStart(2, '0')}.jpg`), true);
    start();
    await D.setPaused(pool, false);
    await waitDone();
    assert.deepEqual(await bySeq(), ['u01', 'u02', 'u03', 'u04', 'u05', 'u06', 'u07', 'u08', 'u09', 'u10']);
  });

  it('G5: ok → OK/1 · fail2 → OK/3 · poison → ERROR/3 (no 4th send) · resent poison is a new row', async () => {
    await submit(['c5_b0_t0_ok.jpg', 'c5_b0_t0_fail2.jpg', 'c5_b0_t0_poison.jpg'], false);
    start();
    await D.setPaused(pool, false);
    await waitDone();
    const rows = (
      await pool.query(
        `SELECT id, original_filename AS f, status, original_status, attempts, seq, cnt_car, cnt_bus, cnt_truck,
                x_upstream, x_request_id, last_error FROM items ORDER BY enqueue_order`,
      )
    ).rows;
    const [ok, fail2, poison] = rows;
    assert.deepEqual([ok.status, ok.original_status, ok.attempts], ['OK', 'OK', 1]);
    assert.deepEqual([fail2.status, fail2.original_status, fail2.attempts], ['OK', 'OK', 3]);
    assert.deepEqual([poison.status, poison.original_status, poison.attempts], ['ERROR', 'ERROR', 3]);
    assert.deepEqual([ok.seq, fail2.seq, poison.seq].sort(), [1, 2, 3]); // a retry keeps its seq
    assert.deepEqual([ok.cnt_car, ok.cnt_bus, ok.cnt_truck], [5, 0, 0]);
    assert.equal(poison.cnt_car, null);
    for (const r of rows) {
      assert.match(r.x_upstream, /^172\.18\.0\.\d:8[12]01$/);
      assert.match(r.x_request_id, /^[0-9a-f]{32}$/);
    }
    assert.match(poison.last_error, /HTTP 500/);

    // X-Attempt 1,2,3 per item; never a 4th
    const sent = (name: string) => ai.seen.filter((s) => s.filename === name).map((s) => s.attempt);
    assert.deepEqual(sent('c5_b0_t0_ok.jpg'), ['1']);
    assert.deepEqual(sent('c5_b0_t0_fail2.jpg'), ['1', '2', '3']);
    assert.deepEqual(sent('c5_b0_t0_poison.jpg'), ['1', '2', '3']);
    assert.ok(ai.seen.every((s) => rows.some((r: any) => r.id === s.itemId)));

    // attempts table: one row per send
    const att = (await pool.query(`SELECT item_id, attempt_no, http_status, x_upstream, x_request_id, latency_ms FROM attempts ORDER BY item_id, attempt_no`)).rows;
    const of = (id: string) => att.filter((a: any) => a.item_id === id);
    assert.deepEqual(of(ok.id).map((a: any) => [a.attempt_no, a.http_status]), [[1, 200]]);
    assert.deepEqual(of(fail2.id).map((a: any) => [a.attempt_no, a.http_status]), [[1, 500], [2, 500], [3, 200]]);
    assert.deepEqual(of(poison.id).map((a: any) => [a.attempt_no, a.http_status]), [[1, 500], [2, 500], [3, 500]]);
    assert.ok(att.every((a: any) => a.x_upstream && a.x_request_id && a.latency_ms >= 0));

    // detections = raw.boxes for successful items only
    const det = (await pool.query(`SELECT item_id, count(*)::int AS n FROM detections GROUP BY item_id`)).rows;
    assert.deepEqual(
      det.map((d: any) => [d.item_id === ok.id ? 'ok' : d.item_id === fail2.id ? 'fail2' : 'poison', d.n]).sort(),
      [['fail2', 5], ['ok', 5]],
    );

    // upstream_stats counts every HTTP answer (7 sends: 1 + 3 + 3, including the 500s)
    const us = (await pool.query(`SELECT upstream, response_count, last_ok_at, last_fail_at FROM upstream_stats ORDER BY upstream`)).rows;
    assert.deepEqual(us.map((u: any) => u.upstream), ['mock-ai-0', 'mock-ai-1']);
    assert.equal(us.reduce((s: number, u: any) => s + u.response_count, 0), 7);

    // resending poison makes a new row with its own 3 attempts
    await submit(['c5_b0_t0_poison.jpg'], false);
    await waitDone();
    const again = (await pool.query(`SELECT status, attempts, seq FROM items WHERE original_filename = 'c5_b0_t0_poison.jpg' ORDER BY enqueue_order`)).rows;
    assert.equal(again.length, 2);
    assert.deepEqual([again[1].status, again[1].attempts, again[1].seq], ['ERROR', 3, 4]);
  });

  it('G5: malformed JSON counts as a failed send → ERROR after 3', async () => {
    await submit(['c1_b0_t0_badjson.jpg'], false);
    start();
    await D.setPaused(pool, false);
    await waitDone();
    const r = (await pool.query(`SELECT status, attempts, last_error FROM items`)).rows[0];
    assert.deepEqual([r.status, r.attempts], ['ERROR', 3]);
    assert.match(r.last_error, /malformed JSON/);
    assert.equal(ai.seen.length, 3);
  });

  it('R1–R4 come from rules.evaluateStatus with the stored image size (R4 → INVALID)', async () => {
    await submit(['c20_b0_t0_w.jpg', 'c31_b0_t0_a.jpg', 'c5_b0_t8_t.jpg'], false);
    await submit(['c5_b0_t0_small.jpg'], false, [319, 480]);
    start();
    await D.setPaused(pool, false);
    await waitDone();
    const r = (await pool.query(`SELECT original_filename AS f, status FROM items ORDER BY enqueue_order`)).rows;
    assert.deepEqual(r.map((x: any) => x.status), ['WARN', 'ALERT', 'ALERT', 'INVALID']);
  });

  it('reset while in flight: a reply for a deleted item writes nothing', async () => {
    await submit(['c5_b0_t0_gone.jpg'], false);
    start();
    await D.setPaused(pool, false);
    await new Promise((r) => setTimeout(r, 5)); // claimed, reply not back yet (15 ms delay)
    await pool.query('TRUNCATE detections, overrides, attempts, items, batches');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal((await pool.query(`SELECT count(*)::int AS n FROM attempts`)).rows[0].n, 0);
  });
});
