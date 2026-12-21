#!/usr/bin/env node
// vast_billing.csv (spec step 7.5): 1-24 h after destroying the instance, export the Billing transactions as CSV
// with our own Playwright storage state ("Export All" of Transaction History on cloud.vast.ai/billing/).
//   node billing_csv.mjs --vast-state <storage-state.json> --out <dir>
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const arg = (k, d = '') => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const state = arg('--vast-state'); const out = path.resolve(arg('--out', '.'));
if (!state) throw new Error('--vast-state is required');
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: state, acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
await page.goto(arg('--url', 'https://cloud.vast.ai/billing/'), { waitUntil: 'domcontentloaded', timeout: 30_000 });
await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {});
await page.waitForTimeout(6_000); // the page keeps polling: networkidle never fires
const section = page.locator('text=Transaction History').first();
await section.scrollIntoViewIfNeeded();
const button = page.getByRole('button', { name: 'Export All' }).first(); // the first one belongs to Transaction History
await button.click(); // opens a menu: Export CSV / Export PDF
const item = page.getByText('Export CSV', { exact: true }).locator('visible=true').first();
const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), item.click()]);
const file = path.join(out, 'vast_billing.csv');
await download.saveAs(file);
console.log(`[billing_csv ${new Date().toISOString()}] saved ${file} (suggested name ${download.suggestedFilename()})`);
await browser.close();
