#!/usr/bin/env node
// Scene gpu-failover.gif (phase failover): /telemetry from second 25 to 45 of failover.py
// (GPU 1 workers are SIGKILLed at second 30): the GPU 1 group (82xx) turns `down`, GPU 0 (81xx) keeps counting.
// Synchronisation: start failover.py with `--start-at <T0>` on the rented machine and give this script the same
// `--t0 <T0>` (UTC ISO). Both clocks are NTP-synced; the badge shows t0+seconds as seen by this recorder.
// From t0+--drive-from it also pushes ORDER items through the web, so /telemetry sees the failed GPU 1 sends.
//
//   T0=$(date -u -d '+120 sec' +%Y-%m-%dT%H:%M:%SZ)
//   node gpu-failover.mjs --t0 $T0 --base-url http://localhost:3430 --hidden ~/hw/hidden_eval --nonce <NONCE>
//        [--from 25] [--to 45] [--stop-at 30] [--drive-from 10] [--out ...] [--prefix rehearsal-]
import path from 'node:path';
import {
  badge, commonOptions, finishGif, loginAs, openRecorder, orderedItems, parseArgs, sleep, startWebDriver, stampText, utcNow,
} from './lib.mjs';

const args = parseArgs();
const o = commonOptions(args);
if (!args.t0 || args.t0 === true) throw new Error('--t0 <UTC ISO time used as failover.py --start-at> is required');
const t0 = Date.parse(String(args.t0));
if (Number.isNaN(t0)) throw new Error(`bad --t0 ${args.t0}`);
const fromS = Number(args.from ?? 25);
const toS = Number(args.to ?? 45);
const stopAtS = Number(args['stop-at'] ?? 30);
const driveFromS = Number(args['drive-from'] ?? 10);
if (toS - fromS > 20) throw new Error('the clip may be at most 20 s');
const items = orderedItems(o.hidden, o.nonce);
const log = (m) => console.log(`[gpu-failover ${utcNow()}] ${m}`);
const group = (u) => (/:81\d\d$/.test(u) ? 'gpu0' : /:82\d\d$/.test(u) ? 'gpu1' : 'other');
const at = (s) => t0 + s * 1000;
const waitUntil = async (ms) => { while (Date.now() < ms) await sleep(Math.min(200, ms - Date.now())); };

if (Date.now() > at(fromS) - 8000) throw new Error(`t0 ${args.t0} is too close or in the past (need ≥ ${fromS - 8} s ahead)`);
log(`t0 ${new Date(t0).toISOString()} · web traffic from t0+${driveFromS}s · clip t0+${fromS}s → t0+${toS}s · GPU 1 stop expected at t0+${stopAtS}s`);

await waitUntil(at(Math.min(driveFromS, fromS - 6)));
const driver = startWebDriver({ baseUrl: o.baseUrl, items, batch: Number(args.batch || 20), target: Number(args.target || 40), log });

const rec = await openRecorder(o.baseUrl);
await loginAs(rec.context, o.baseUrl, 'admin1');
await waitUntil(at(fromS - 5));
const page = await rec.context.newPage();
const tPage = Date.now();
await page.goto('/telemetry');
await page.locator('[data-testid="upstream-row"]').first().waitFor({ timeout: 20_000 }).catch(() => {});
const snap = () => page.locator('[data-testid="upstream-row"]').evaluateAll((trs) => trs.map((t) => ({
  upstream: t.getAttribute('data-upstream'), state: t.getAttribute('data-state'), count: Number(t.getAttribute('data-count')),
})));
const badgeNow = () => {
  const s = (Date.now() - t0) / 1000;
  return badge(page, `failover t0+${s.toFixed(1)} s · GPU 1 stop at ${stopAtS} s${s >= stopAtS ? ' (stopped)' : ''}`);
};
await waitUntil(at(fromS));
const tStart = Date.now();
const before = await snap();
let lastReload = Date.now();
const stamps = [await stampText(page)];
while (Date.now() < at(toS)) {
  await badgeNow();
  const s = (Date.now() - t0) / 1000;
  // refresh the server-rendered build-stamp time now and then, but not right around the stop
  if (Date.now() - lastReload > 6000 && Math.abs(s - stopAtS) > 2 && at(toS) - Date.now() > 2000) {
    await page.reload(); await page.locator('[data-testid="upstream-row"]').first().waitFor().catch(() => {});
    lastReload = Date.now(); stamps.push(await stampText(page));
  }
  await sleep(200);
}
const after = await snap();
const tEnd = Date.now();
await driver.stop();

const gif = path.join(o.outDir, `${o.prefix}gpu-failover.gif`);
log(await finishGif(rec, page, { startS: (tStart - tPage) / 1000, maxS: (tEnd - tStart) / 1000, outFile: gif, keepVideo: o.keepVideo }));
const fmt = (rows) => rows.map((r) => `${r.upstream}=${r.state}/${r.count}`).join(' ');
log(`at t0+${fromS}s: ${fmt(before)}`);
log(`at t0+${toS}s: ${fmt(after)}`);
log(`web items sent ${driver.sent} · build-stamp: ${stamps.at(-1)}`);
const sum = (rows, g) => rows.filter((r) => group(r.upstream) === g).reduce((a, r) => a + r.count, 0);
const gpu1 = after.filter((r) => group(r.upstream) === 'gpu1');
const ok = gpu1.length > 0 && gpu1.every((r) => r.state === 'down')
  && after.some((r) => group(r.upstream) === 'gpu0' && r.state === 'up') && sum(after, 'gpu0') > sum(before, 'gpu0');
if (!ok) { console.error('[gpu-failover] CHECK FAILED: GPU 1 rows must all be down and GPU 0 must still be up and counting'); process.exit(1); }
log('CHECK OK');
