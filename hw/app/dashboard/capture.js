#!/usr/bin/env node
// Playwright screenshot loop: JPEG quality 70 at 1280px, every 20 seconds.
// Usage: node dashboard/capture.js --phase train --out ~/hw/evidence/evidence/live/timelapse/frames
// Optional: DASHBOARD_URL, CAPTURE_COUNT, CAPTURE_START_INDEX, PRIVACY_SELECTORS.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');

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
const selectors = (process.env.PRIVACY_SELECTORS || [
  '[data-private]', '[data-testid*="email" i]', '[data-testid*="api-key" i]',
  '[class*="email" i]', '[class*="api-key" i]', '[class*="apikey" i]',
  'input[type="email"]', 'input[autocomplete="email"]',
].join(',')).split(',').map(s => s.trim()).filter(Boolean);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  // Blur common identity/credential controls even if a Vast page is opened in
  // the same tab. The selectors are configurable for UI changes.
  const blurCss = `${selectors.join(',')} { filter: blur(12px) !important; }`;
  await page.addStyleTag({ content: blurCss });
  let n = start;
  try {
    while (!count || n < start + count) {
      await page.evaluate(() => document.fonts?.ready);
      await page.screenshot({ path: path.join(out, `${phase}_${String(n).padStart(4, '0')}.jpg`),
        type: 'jpeg', quality: 70, fullPage: false });
      n += 1;
      if (count && n >= start + count) break;
      await sleep(intervalMs);
    }
  } finally {
    await context.close();
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
