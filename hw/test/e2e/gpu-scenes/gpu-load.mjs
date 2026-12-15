#!/usr/bin/env node
// Scene gpu-load.gif (phase load · c3): /telemetry while load runs; the counters of BOTH GPU groups rise.
// /telemetry counts only what the web's Dispatcher sends, so this script also pushes ORDER items through the
// web (staff1/staff2, batches of --batch, keeping about --target normal items pending) while it records.
// Run it while `loadgen.py --config c3` is running on the rented machine.
//
//   node gpu-load.mjs --base-url http://localhost:3430 --hidden ~/hw/hidden_eval --nonce <NONCE>
//        [--duration 18] [--lead 6] [--batch 20] [--target 40] [--out ...] [--prefix rehearsal-]
import path from 'node:path';
import {
  badge, commonOptions, finishGif, loginAs, openRecorder, orderedItems, parseArgs, sleep, startWebDriver, stampText, utcNow,
} from './lib.mjs';

const args = parseArgs();
const o = commonOptions(args);
const durationS = Math.min(19, Number(args.duration || 18));
const leadS = Number(args.lead || 6);
const items = orderedItems(o.hidden, o.nonce);
const log = (m) => console.log(`[gpu-load ${utcNow()}] ${m}`);
const group = (u) => (/:81\d\d$/.test(u) ? 'gpu0' : /:82\d\d$/.test(u) ? 'gpu1' : 'other');

const driver = startWebDriver({ baseUrl: o.baseUrl, items, batch: Number(args.batch || 20), target: Number(args.target || 40), log });
log(`web traffic started · ${leadS}s lead before recording`);

const rec = await openRecorder(o.baseUrl);
await loginAs(rec.context, o.baseUrl, 'admin1');
const page = await rec.context.newPage();
const tPage = Date.now();
await page.goto('/telemetry');
await sleep(leadS * 1000);

const snap = () => page.locator('[data-testid="upstream-row"]').evaluateAll((trs) => trs.map((t) => ({
  upstream: t.getAttribute('data-upstream'), state: t.getAttribute('data-state'), count: Number(t.getAttribute('data-count')),
})));
const sums = (rows) => rows.reduce((a, r) => { const g = group(r.upstream); a[g] = (a[g] || 0) + r.count; return a; }, {});

await page.reload();
await page.locator('[data-testid="upstream-row"]').first().waitFor({ timeout: 30_000 });
await sleep(800);
const tStart = Date.now();
const first = sums(await snap());
const stamps = [];
let lastReload = Date.now();
while (Date.now() - tStart < durationS * 1000) {
  await badge(page, `load c3 · web + loadgen · ${((Date.now() - tStart) / 1000).toFixed(0)} s`);
  if (Date.now() - lastReload > 6000) { // refresh the server-rendered build-stamp time
    await page.reload(); await page.locator('[data-testid="upstream-row"]').first().waitFor(); lastReload = Date.now();
    stamps.push(await stampText(page));
  }
  await sleep(250);
}
const lastRows = await snap();
const last = sums(lastRows);
stamps.push(await stampText(page));
const tEnd = Date.now();
await driver.stop();

const gif = path.join(o.outDir, `${o.prefix}gpu-load.gif`);
log(await finishGif(rec, page, { startS: (tStart - tPage) / 1000, maxS: (tEnd - tStart) / 1000, outFile: gif, keepVideo: o.keepVideo }));
log(`web items sent ${driver.sent} · rejected batches ${driver.rejected}`);
log(`counts at start ${JSON.stringify(first)} → end ${JSON.stringify(last)}`);
log(`upstreams: ${lastRows.map((r) => `${r.upstream}=${r.state}/${r.count}`).join(' ')}`);
log(`build-stamp: ${stamps.at(-1)}`);
const ok = ['gpu0', 'gpu1'].every((g) => (last[g] || 0) > (first[g] || 0));
if (!ok) { console.error('[gpu-load] CHECK FAILED: the counters of both GPU groups must rise during the clip'); process.exit(1); }
log('CHECK OK');
