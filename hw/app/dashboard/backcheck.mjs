#!/usr/bin/env node
// vast_backcheck.mp4 (spec step 7.4): within 60 min after destroying the instance, record ONE continuous video:
// Vast.ai Billing (the instance's row: label, start, end, amount) -> Vast.ai Instances (empty).
// Private data (e-mail, remaining balance/credit, API keys) is blurred from the very first frame: a cover hides the
// page until the blur pass has run, and the blur pass repeats every 300 ms so re-rendered elements stay blurred.
// A corner badge shows the UTC clock (seconds) and the nonce.
//
//   node backcheck.mjs --vast-state <storage-state.json> --nonce <NONCE> --label <hw-..> --out <dir>
//        [--preview]   (screenshots only, no video: check the blur first)
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (k, d = '') => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const state = arg('--vast-state'); const nonce = arg('--nonce'); const label = arg('--label');
const out = path.resolve(arg('--out', 'backcheck-out'));
const preview = process.argv.includes('--preview');
const billingUrl = arg('--billing-url', 'https://cloud.vast.ai/billing/');
const instancesUrl = arg('--instances-url', 'https://cloud.vast.ai/instances/');
if (!state || !nonce || !label) throw new Error('--vast-state, --nonce and --label are required');
await fs.mkdir(out, { recursive: true });

const init = ({ nonce, label }) => {
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/;
  const key = /\b[A-Za-z0-9_-]{32,}\b/;
  const money = /(credit|balance)/i;
  const blur = () => {
    if (!document.body) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent || ''; const el = n.parentElement;
      if (!el || el.closest('#hw-badge')) continue;
      if (email.test(t) || key.test(t)) el.style.setProperty('filter', 'blur(10px)', 'important');
      if (money.test(t)) {
        el.style.setProperty('filter', 'blur(10px)', 'important');
        // the amount usually sits next to the word: blur the small parent box too (never a big container)
        const p = el.parentElement;
        if (p && (p.innerText || '').length < 80) p.style.setProperty('filter', 'blur(10px)', 'important');
        // the remaining balance is a big number elsewhere in the same card: blur the whole small card
        let card = null;
        for (let a = el.parentElement, k = 0; a && k < 8; a = a.parentElement, k++) {
          const r = a.getBoundingClientRect();
          if (r.width <= 470 && r.height <= 320) card = a; else break;
        }
        if (card && /\$\s?\d/.test(card.innerText || '')) card.style.setProperty('filter', 'blur(14px)', 'important');
      }
    }
    for (const i of document.querySelectorAll('input')) {
      if (email.test(i.value || '') || key.test(i.value || '')) i.style.setProperty('filter', 'blur(10px)', 'important');
    }
  };
  const badge = () => {
    let b = document.getElementById('hw-badge');
    if (!b) {
      b = document.createElement('div'); b.id = 'hw-badge';
      b.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:2147483647;background:#111;color:#ffe066;'
        + 'font:bold 15px monospace;padding:6px 10px;border-radius:6px;pointer-events:none';
      document.documentElement.appendChild(b);
    }
    b.textContent = `${new Date().toISOString().slice(0, 19)}Z UTC · nonce ${nonce} · ${label}`;
  };
  const cover = () => {
    if (document.getElementById('hw-cover')) return;
    const c = document.createElement('div'); c.id = 'hw-cover';
    c.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#1b1f27;color:#ccc;display:flex;'
      + 'align-items:center;justify-content:center;font:20px sans-serif';
    c.textContent = 'loading · private data blurred before display';
    document.documentElement.appendChild(c);
  };
  window.__hwUncover = () => { blur(); document.getElementById('hw-cover')?.remove(); };
  // init scripts run before <html> exists: add the cover the moment the root element appears
  if (document.documentElement) cover();
  else {
    const mo = new MutationObserver(() => { if (document.documentElement) { cover(); mo.disconnect(); } });
    mo.observe(document, { childList: true });
  }
  setInterval(() => { if (document.documentElement) { blur(); badge(); } }, 300);
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: state, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
  ...(preview ? {} : { recordVideo: { dir: out, size: { width: 1280, height: 720 } } }),
});
await context.addInitScript(init, { nonce, label });
const page = await context.newPage();
const log = (m) => console.log(`[backcheck ${new Date().toISOString()}] ${m}`);

async function show(url, name, holdMs) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(6_000); // cloud.vast.ai keeps polling: networkidle never fires
  await page.evaluate(() => window.__hwUncover());
  await page.waitForTimeout(500);
  if (preview) await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  log(`${name}: ${url}`);
  await page.waitForTimeout(holdMs);
}

await show(billingUrl, 'billing', preview ? 0 : 8_000);
// scroll slowly so the instance rows below the fold are visible too
await page.mouse.move(640, 600);
for (let i = 0; i < 4; i++) {
  await page.mouse.wheel(0, 300); await page.waitForTimeout(preview ? 800 : 2_500);
  if (preview) await page.screenshot({ path: path.join(out, `billing-scroll${i + 1}.png`) });
}
// expand the instance's transaction row (shows label / start / end)
const instanceId = arg('--instance-id');
if (instanceId) {
  const cell = page.getByText(instanceId, { exact: true }).first();
  const row = cell.locator('xpath=ancestor::*[.//button or .//*[name()="svg"]][1]');
  const opened = await row.locator('button, [role="button"], svg').last().click({ timeout: 5_000 }).then(() => true, () => false);
  if (!opened) await cell.click({ timeout: 5_000 }).catch(() => {});
  await page.waitForTimeout(preview ? 1_500 : 6_000);
  if (preview) await page.screenshot({ path: path.join(out, 'billing-row.png') });
}
await show(instancesUrl, 'instances', preview ? 0 : 6_000);
const video = page.video();
await context.close(); await browser.close();
if (video) {
  const webm = await video.path();
  const mp4 = path.join(out, 'vast_backcheck.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', 'scale=1280:720', '-c:v', 'libx264', '-crf', '28',
    '-preset', 'slow', '-pix_fmt', 'yuv420p', '-an', mp4]);
  log(`video: ${mp4}`);
}
