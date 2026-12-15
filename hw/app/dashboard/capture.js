#!/usr/bin/env node
// Timelapse capture of the Live Training Dashboard (README "ขั้นที่ 4"), run on OUR machine.
// Every 20 s (fixed cadence): screenshot the Vast.ai Instances page with our own storage state
// (email / balance / API key blurred BEFORE every shot) -> put it into dashboard panel 1 ->
// screenshot the dashboard 1280x720 as JPEG quality 70 named <phase>_0001.jpg, ... -> run the
// upload command for that frame at once (copy to ~/evidence/evidence/live/timelapse/frames/ on the rental).
//
// Usage:
//   node dashboard/capture.js --phase train --out ./frames \
//     --vast-state /path/outside/repo/vast-storage-state.json \
//     --upload-cmd 'scp -P <port> {file} root@<host>:~/evidence/evidence/live/timelapse/frames/'
// Options / env: --count N (0 = until Ctrl-C) · DASHBOARD_URL (default http://127.0.0.1:8765/ via the SSH tunnel)
//   CAPTURE_START_INDEX (continue numbering after a restart) · VAST_URL · VAST_BLUR_SELECTORS (comma list)
//   --no-vast (skip panel 1 screenshot, e.g. for a dry run)
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const phase = arg('--phase', process.env.PHASE || 'train').toLowerCase();
if (!['train', 'eval'].includes(phase)) throw new Error('--phase must be train or eval');
const out = path.resolve(arg('--out', process.env.CAPTURE_DIR || 'frames'));
const intervalMs = 20_000;
const count = Number(arg('--count', process.env.CAPTURE_COUNT || '0')); // 0 = until Ctrl-C
const start = Number(process.env.CAPTURE_START_INDEX || '1');
const url = process.env.DASHBOARD_URL || 'http://127.0.0.1:8765/';
const vastState = process.argv.includes('--no-vast') ? '' : arg('--vast-state', process.env.VAST_STORAGE_STATE || '');
const vastUrl = process.env.VAST_URL || 'https://cloud.vast.ai/instances/';
const uploadCmd = arg('--upload-cmd', process.env.UPLOAD_CMD || '');
const vastSelectors = (process.env.VAST_BLUR_SELECTORS || [
  '[data-private]', '[data-testid*="email" i]', '[data-testid*="api-key" i]', '[data-testid*="balance" i]',
  '[class*="email" i]', '[class*="api-key" i]', '[class*="apikey" i]', '[class*="balance" i]', '[class*="credit" i]',
  'input[type="email"]', 'input[autocomplete="email"]',
].join(',')).split(',').map(s => s.trim()).filter(Boolean);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Blur by selector AND by text: e-mail addresses, credit/balance amounts and long key-like tokens.
// The hourly price of the instance row stays visible (README panel 1 needs it).
async function blurPrivate(page) {
  await page.addStyleTag({ content: `${vastSelectors.join(',')} { filter: blur(12px) !important; }` });
  await page.evaluate(() => {
    const email = /[\w.+-]+@[\w-]+\.[\w.]+/;
    const money = /(credit|balance)/i;
    const key = /\b[A-Za-z0-9_-]{32,}\b/;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const hits = new Set();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent || '';
      const el = n.parentElement;
      if (!el) continue;
      if (email.test(t) || key.test(t)) hits.add(el);
      if (money.test(t)) { hits.add(el); if (el.parentElement) hits.add(el.parentElement); }
    }
    for (const el of document.querySelectorAll('input')) {
      if (email.test(el.value || '') || key.test(el.value || '')) hits.add(el);
    }
    hits.forEach(el => { el.style.setProperty('filter', 'blur(12px)', 'important'); });
  });
}

function upload(file) {
  if (!uploadCmd) return Promise.resolve();
  const cmd = uploadCmd.split('{file}').join(JSON.stringify(file));
  return new Promise(resolve => {
    const child = spawn('sh', ['-c', cmd], { stdio: 'inherit' });
    const timer = setTimeout(() => child.kill('SIGKILL'), 15_000);
    child.on('exit', code => { clearTimeout(timer); if (code) console.error(`upload exit ${code}: ${file}`); resolve(); });
    child.on('error', e => { clearTimeout(timer); console.error(`upload error: ${e.message}`); resolve(); });
  });
}

async function main() {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  let vastPage = null;
  if (vastState) {
    const vastContext = await browser.newContext({ storageState: vastState, viewport: { width: 1280, height: 720 } });
    vastPage = await vastContext.newPage();
  }
  let n = start;
  const t0 = Date.now();
  try {
    while (!count || n < start + count) {
      if (vastPage) {
        try {
          // cloud.vast.ai keeps polling, so 'networkidle' never fires (tested 15 Dec 2569 with a real login): wait for load + 5 s
          await vastPage.goto(vastUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
          await vastPage.waitForLoadState('load', { timeout: 10_000 }).catch(() => {});
          await vastPage.waitForTimeout(5_000);
          await blurPrivate(vastPage);
          const shot = await vastPage.screenshot({ type: 'jpeg', quality: 70 });
          const src = `data:image/jpeg;base64,${shot.toString('base64')}`;
          await page.evaluate(s => {
            const img = document.getElementById('vast-shot');
            img.src = s; img.style.display = 'block';
            document.getElementById('vast-fallback').style.display = 'none';
            document.getElementById('vast-hint').textContent = `cloud.vast.ai/instances · ${new Date().toISOString().slice(11, 19)} UTC`;
          }, src);
        } catch (e) { console.error(`vast screenshot failed: ${e.message}`); }
      }
      await page.evaluate(() => document.fonts?.ready);
      const file = path.join(out, `${phase}_${String(n).padStart(4, '0')}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 70, fullPage: false });
      await upload(file);
      n += 1;
      if (count && n >= start + count) break;
      await sleep(Math.max(0, t0 + (n - start) * intervalMs - Date.now())); // fixed 20 s cadence, no drift
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
