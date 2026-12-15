#!/usr/bin/env node
// Scene gpu-e2e.gif (phase serve · C1): staff1 sends the first 10 items of ORDER through the web,
// /results shows their final statuses, then admin1's /telemetry shows the upstreams of both GPU groups `up`.
// The build-stamp stays pinned at the bottom of every frame.
// It also writes <state>/c1-items.json (the 10 web item ids) for ai/deploy/e2e_report.py.
//
//   node gpu-e2e.mjs --base-url http://localhost:3430 --hidden ~/hw/hidden_eval --nonce <NONCE> [--reset]
//        [--out ../../../evidence/gif] [--prefix rehearsal-] [--state ../../../results/deploy] [--timeout 180]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  REPO_HW, badge, commonOptions, finishGif, loginAs, openRecorder, orderedItems, parseArgs, sleep, stampText, testReset, utcNow,
} from './lib.mjs';

const FINAL = new Set(['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR']);
const args = parseArgs();
const o = commonOptions(args);
const stateDir = path.resolve(String(args.state || path.join(REPO_HW, 'results/deploy')));
const timeoutMs = Number(args.timeout || 180) * 1000;
const items = orderedItems(o.hidden, o.nonce).slice(0, 10);
const log = (m) => console.log(`[gpu-e2e ${utcNow()}] ${m}`);

if (args.reset) {
  await testReset(o.baseUrl, String(args['test-key'] || process.env.TEST_KEY || 'hw-test-key'));
  log('web reset (items, results and upstream counters cleared)');
}

const rec = await openRecorder(o.baseUrl);
await loginAs(rec.context, o.baseUrl, 'staff1');
const page = await rec.context.newPage();
const tPage = Date.now();
await page.goto('/submit');
await page.locator('[data-testid="submit-files"]').waitFor();
const tStart = Date.now();
await badge(page, 'C1 · staff1 · first 10 items of ORDER');
await page.setInputFiles('[data-testid="submit-files"]', items.map((i) => i.file));
await sleep(1500);
const respP = page.waitForResponse((r) => r.url().endsWith('/api/submit') && r.request().method() === 'POST');
await page.click('[data-testid="submit-send"]');
const resp = await respP;
const sub = await resp.json();
if (resp.status() !== 201) throw new Error(`submit rejected: HTTP ${resp.status()} ${JSON.stringify(sub)}`);
const submittedAt = utcNow();
log(`batch ${sub.batchId}: ${sub.count} items accepted`);
await sleep(1000);

// /results: wait until the 10 rows of this batch have a final status (read from the page's own result-row attributes)
await page.goto('/results');
await badge(page, 'C1 · /results · waiting for final status');
const ids = new Set(sub.items.map((i) => i.id));
let rows = [];
const deadline = Date.now() + timeoutMs;
for (;;) {
  const api = await page.request.get('/api/items');
  const all = (await api.json()).items || [];
  rows = all.filter((r) => ids.has(r.id));
  if (rows.length === ids.size && rows.every((r) => FINAL.has(r.status))) break;
  if (Date.now() > deadline) throw new Error(`timeout: ${rows.filter((r) => FINAL.has(r.status)).length}/10 final`);
  await sleep(500);
}
await page.waitForFunction((names) => {
  const fin = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
  const seen = new Map();
  for (const tr of document.querySelectorAll('[data-testid="result-row"]')) {
    const n = tr.getAttribute('data-item');
    if (names.includes(n) && !seen.has(n)) seen.set(n, tr.getAttribute('data-status'));
  }
  return seen.size === names.length && [...seen.values()].every((s) => fin.includes(s));
}, items.map((i) => i.name), { timeout: 15_000 });
await badge(page, 'C1 · 10/10 final status');
await sleep(3000);

// /telemetry as admin1: upstream rows of GPU 0 (81xx) and GPU 1 (82xx) must be `up`
await loginAs(rec.context, o.baseUrl, 'admin1');
await page.goto('/telemetry');
await badge(page, 'C1 · /telemetry (admin1)');
await page.locator('[data-testid="upstream-row"]').first().waitFor({ timeout: 15_000 });
await sleep(2500);
const ups = await page.locator('[data-testid="upstream-row"]').evaluateAll((trs) => trs.map((t) => ({
  upstream: t.getAttribute('data-upstream'), state: t.getAttribute('data-state'), count: Number(t.getAttribute('data-count')),
})));
const stamp = await stampText(page);
await sleep(2000);
const tEnd = Date.now();

const gif = path.join(o.outDir, `${o.prefix}gpu-e2e.gif`);
log(await finishGif(rec, page, { startS: (tStart - tPage) / 1000 + 0.2, maxS: (tEnd - tStart) / 1000, outFile: gif, keepVideo: o.keepVideo }));

const group = (u) => (/:81\d\d$/.test(u) ? 'gpu0' : /:82\d\d$/.test(u) ? 'gpu1' : 'other');
const upGroups = [...new Set(ups.filter((u) => u.state === 'up').map((u) => group(u.upstream)))].sort();
const rowGroups = [...new Set(rows.map((r) => group(r.upstream || '')))].sort();
mkdirSync(stateDir, { recursive: true });
const state = {
  scene: 'gpu-e2e', base_url: o.baseUrl, batch_id: sub.batchId, submitted_at: submittedAt, build_stamp: stamp,
  items: items.map((it) => {
    const db = sub.items.find((x) => x.filename === it.name);
    return { id: it.id, filename: it.name, item_id: db?.id ?? null };
  }),
  telemetry: ups,
};
writeFileSync(path.join(stateDir, `${o.prefix}c1-items.json`), JSON.stringify(state, null, 2) + '\n');
log(`build-stamp: ${stamp}`);
log(`statuses: ${rows.map((r) => r.status).join(' ')}`);
log(`result upstream groups: ${rowGroups.join(',')} · telemetry groups up: ${upGroups.join(',')}`);
const ok = rowGroups.includes('gpu0') && rowGroups.includes('gpu1') && upGroups.includes('gpu0') && upGroups.includes('gpu1')
  && rows.every((r) => /^[0-9a-f]{32}$/.test(r.requestId || ''));
if (!ok) { console.error('[gpu-e2e] CHECK FAILED: need both GPU groups in data-upstream and up in /telemetry, 32-hex request ids'); process.exit(1); }
log('CHECK OK');
