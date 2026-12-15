// Shared helpers for the three GPU scene recorders (gpu-e2e · gpu-load · gpu-failover).
// Runs on our machine against the web in AI_MODE=gpu. Needs @playwright/test from ../node_modules and ffmpeg.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_HW = path.resolve(HERE, '../../..'); // .../hw
const TO_GIF = path.resolve(HERE, '../tools/to_gif.sh');
export const VIEW = { width: 960, height: 540 };
export const PASSWORD = process.env.HW_PASSWORD || 'Hw-test-pass';

/** --key value / --flag  →  { key: value, flag: true }; env fallbacks are applied by the callers. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument: ${a}`);
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

export function commonOptions(args) {
  const baseUrl = String(args['base-url'] || process.env.BASE_URL || 'http://localhost:3430').replace(/\/+$/, '');
  const hidden = path.resolve(String(args.hidden || process.env.HIDDEN_EVAL || path.join(os.homedir(), 'hw/hidden_eval')));
  const nonce = String(args.nonce || process.env.NONCE || '').trim();
  const outDir = path.resolve(String(args.out || process.env.SCENE_OUT || path.join(REPO_HW, 'evidence/gif')));
  const prefix = String(args.prefix || process.env.SCENE_PREFIX || '');
  return { baseUrl, hidden, nonce, outDir, prefix, keepVideo: Boolean(args['keep-video']) };
}

/** ORDER from the spec: sorted(IDS, key=sha256(f"{NONCE}:{id}")) · IDS = id column of manifest.csv. */
export function orderedItems(hiddenDir, nonce) {
  if (!/^[a-z0-9]{12}$/.test(nonce)) throw new Error('NONCE must be the assigned 12-character value (--nonce or env NONCE)');
  const manifest = path.join(hiddenDir, 'manifest.csv');
  const lines = readFileSync(manifest, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const header = lines[0].split(',').map((h) => h.trim());
  const col = header.indexOf('id');
  if (col < 0) throw new Error(`${manifest}: no id column`);
  const ids = lines.slice(1).map((l) => l.split(',')[col].trim());
  const key = (id) => createHash('sha256').update(`${nonce}:${id}`).digest('hex');
  const order = [...ids].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  const files = readdirSync(hiddenDir);
  return order.map((id) => {
    const name = files.includes(id) && !id.endsWith('.csv') ? id : files.filter((f) => f.startsWith(`${id}.`))[0];
    if (!name) throw new Error(`image for manifest id ${id} not found in ${hiddenDir}`);
    return { id, name, file: path.join(hiddenDir, name) };
  });
}

export const mimeOf = (name) => (/\.png$/i.test(name) ? 'image/png' : 'image/jpeg');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const utcNow = () => new Date().toISOString();

/** Plain fetch session (no browser) for driving traffic and reading JSON APIs. */
export class WebSession {
  constructor(baseUrl) { this.baseUrl = baseUrl; this.cookie = ''; }
  static async login(baseUrl, username) {
    const s = new WebSession(baseUrl);
    const r = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password: PASSWORD }),
    });
    if (!r.ok) throw new Error(`login ${username}: HTTP ${r.status} ${await r.text()}`);
    s.cookie = (r.headers.getSetCookie?.() ?? [r.headers.get('set-cookie')]).filter(Boolean).map((c) => c.split(';')[0]).join('; ');
    return s;
  }
  async json(p, init = {}) {
    const r = await fetch(`${this.baseUrl}${p}`, { ...init, headers: { ...(init.headers || {}), cookie: this.cookie } });
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = { raw: text }; }
    return { status: r.status, headers: r.headers, body };
  }
  async submit(items, urgent = false) {
    const fd = new FormData();
    for (const it of items) fd.append('files', new Blob([readFileSync(it.file)], { type: mimeOf(it.name) }), it.name);
    if (urgent) fd.append('urgent', 'true');
    return this.json('/api/submit', { method: 'POST', body: fd });
  }
}

export async function testReset(baseUrl, testKey) {
  const r = await fetch(`${baseUrl}/api/test/reset`, { method: 'POST', headers: { 'X-Test-Key': testKey } });
  if (!r.ok) throw new Error(`reset: HTTP ${r.status} ${await r.text()}`);
}

/**
 * Background traffic through the WEB (not loadgen): /telemetry only counts what the Dispatcher sent.
 * Keeps about `target` normal items pending by submitting batches of `batch` (≤ 30, G1) items of ORDER.
 */
export function startWebDriver({ baseUrl, items, users = ['staff1', 'staff2'], batch = 20, target = 40, log = () => {} }) {
  let running = true; let sent = 0; let next = 0; let rejected = 0;
  const loop = (async () => {
    const admin = await WebSession.login(baseUrl, 'admin1');
    const staff = await Promise.all(users.map((u) => WebSession.login(baseUrl, u)));
    let turn = 0;
    while (running) {
      const t = await admin.json('/api/telemetry');
      const pending = Number(t.body?.pending ?? 0);
      if (pending < target) {
        const pick = Array.from({ length: batch }, (_, k) => items[(next + k) % items.length]);
        const r = await staff[turn++ % staff.length].submit(pick);
        if (r.status === 201) { sent += pick.length; next += pick.length; } else { rejected++; log(`submit HTTP ${r.status}`); }
      }
      await sleep(400);
    }
  })().catch((e) => { log(`driver stopped: ${e.message}`); });
  return { get sent() { return sent; }, get rejected() { return rejected; }, async stop() { running = false; await loop; } };
}

/** Makes the build-stamp always visible at the bottom of the recorded viewport (the page itself is unchanged). */
const STAMP_CSS = `footer.stamp{position:fixed!important;left:0;right:0;bottom:0;z-index:2147483000;
  background:#fff8d6!important;color:#111!important;border-top:2px solid #c90!important;font-size:13px!important;}
  body{padding-bottom:44px!important}
  #scene-badge{position:fixed;bottom:44px;right:8px;z-index:2147483001;background:#111;color:#fff;font:600 12px ui-monospace,Consolas,monospace;
  padding:4px 8px;border-radius:4px;opacity:.85;pointer-events:none}`;

export async function openRecorder(baseUrl) {
  const videoDir = mkdtempSync(path.join(os.tmpdir(), 'gpu-scene-'));
  const browser = await chromium.launch({ chromiumSandbox: false });
  const context = await browser.newContext({ viewport: VIEW, baseURL: baseUrl, recordVideo: { dir: videoDir, size: VIEW } });
  await context.addInitScript((css) => {
    const add = () => { if (!document.getElementById('scene-css')) { const s = document.createElement('style'); s.id = 'scene-css'; s.textContent = css; document.head.appendChild(s); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
  }, STAMP_CSS);
  return { browser, context, videoDir };
}

/** Switches the browser session to another user through the login API (no login page in the clip). */
export async function loginAs(context, baseUrl, username) {
  const r = await context.request.post(`${baseUrl}/api/auth/login`, { data: { username, password: PASSWORD } });
  if (!r.ok()) throw new Error(`login ${username}: HTTP ${r.status()}`);
}

/** Small label in the top-right corner of the clip (e.g. the failover second); it is the recorder's own clock. */
export async function badge(page, text) {
  await page.evaluate((t) => {
    let b = document.getElementById('scene-badge');
    if (!b) { b = document.createElement('div'); b.id = 'scene-badge'; document.body.appendChild(b); }
    b.textContent = t;
  }, text).catch(() => {});
}

export async function stampText(page) {
  return page.locator('[data-testid="build-stamp"]').first().innerText().catch(() => '');
}

/**
 * Closes the context, cuts the video to [startS, startS + maxS] (seconds from page creation)
 * and converts it with tools/to_gif.sh (10 fps · 960 px · < 3 MB · ≤ 20 s).
 */
export async function finishGif({ browser, context, videoDir }, page, { startS, maxS = 19.5, outFile, keepVideo }) {
  const video = page.video();
  await context.close();
  await browser.close();
  const webm = await video.path();
  mkdirSync(path.dirname(outFile), { recursive: true });
  const cut = path.join(videoDir, 'cut.mp4');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', Math.max(0, startS).toFixed(2), '-i', webm,
    '-t', maxS.toFixed(2), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', cut]);
  const res = execFileSync('bash', [TO_GIF, cut, outFile], { encoding: 'utf8' }).trim();
  if (keepVideo) execFileSync('cp', [webm, outFile.replace(/\.gif$/, '.webm')]);
  rmSync(videoDir, { recursive: true, force: true });
  return `${outFile}: ${res}`;
}

export function fileSize(p) { return existsSync(p) ? statSync(p).size : 0; }
