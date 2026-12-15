import fs from 'node:fs';
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { login } from './ui';

// override with E2E_APP_DIR to test a stack other than the long-lived roadcount one (e.g. a fresh clone)
export const APP_DIR = process.env.E2E_APP_DIR ?? '/workspace/plans/roadcount/app';
export const NGINX_LOG = `${APP_DIR}/logs/nginx_access.log`;
export const FINAL_STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];

export type Row = Record<string, string | null>;
export type ApiItem = Record<string, unknown>;

/** ชื่อไฟล์ชุด c5_b0_t0_<prefix>01…NN.jpg */
export function seqNames(prefix: string, from: number, to: number): string[] {
  const names: string[] = [];
  for (let i = from; i <= to; i += 1) names.push(`c5_b0_t0_${prefix}${String(i).padStart(2, '0')}.jpg`);
  return names;
}

export function fixtureFile(name: string): string {
  return fixturePath(name) as string;
}

export function uploadFile(name: string) {
  const mimeType = name.endsWith('.png') ? 'image/png' : name.endsWith('.gif') ? 'image/gif' : 'image/jpeg';
  return { name, buffer: fs.readFileSync(fixtureFile(name)), mimeType };
}

/** S-COUNT: จำนวนรายการจาก GET /api/items ด้วย cookie ของผู้ใช้ */
export async function apiItems(request: APIRequestContext): Promise<ApiItem[]> {
  const response = await request.get('/api/items');
  expect(response.ok(), `GET /api/items HTTP ${response.status()}`).toBeTruthy();
  const body = await response.json();
  return Array.isArray(body) ? body : (body.items as ApiItem[]);
}

export async function countItems(request: APIRequestContext): Promise<number> {
  return (await apiItems(request)).length;
}

/** S-SEND ผ่าน UI แล้วรอคำตอบของ POST /api/submit คืน HTTP status และข้อความ submit-error (ถ้ามี) */
export async function sendUi(page: Page, names: string[], urgent = false) {
  await page.goto('/submit');
  if (names.length) await page.getByTestId('submit-files').setInputFiles(names.map(fixtureFile));
  if (urgent) await page.getByTestId('submit-urgent').check();
  const responsePromise = page.waitForResponse(
    (r) => r.url().includes('/api/submit') && r.request().method() === 'POST',
    { timeout: 30_000 },
  ).catch(() => null);
  await page.getByTestId('submit-send').click();
  const response = await responsePromise;
  const status = response ? response.status() : 0;
  let error = '';
  if (status === 0 || status >= 400) {
    const box = page.getByTestId('submit-error');
    await expect(box, 'submit-error ต้องแสดงเมื่อถูกปฏิเสธ').toBeVisible({ timeout: 10_000 });
    error = (await box.innerText()).trim();
  }
  return { status, error, headers: response ? response.headers() : {} };
}

/** ตรวจว่าการส่งผ่าน UI ถูกปฏิเสธและแสดง submit-error ที่ไม่ว่าง */
export async function expectUiRejected(page: Page, names: string[], urgent = false) {
  const result = await sendUi(page, names, urgent);
  expect(result.status, `UI submit ${names.length} files should be rejected`).toBeGreaterThanOrEqual(400);
  expect(result.error, 'submit-error ไม่ว่าง').not.toBe('');
  return result;
}

const rowAttributes = ['item', 'unit', 'urgent', 'status', 'original-status', 'seq', 'attempts', 'upstream', 'request-id'];

export async function readAllRows(page: Page): Promise<Row[]> {
  return page.locator('[data-testid="result-row"]').evaluateAll((elements, attributes) => elements.map((element) => Object.fromEntries(
    attributes.map((name) => [name, element.getAttribute(`data-${name}`)]),
  )), rowAttributes);
}

/**
 * S-WAIT แบบหลายแถว: เปิด /results ซ้ำจนมีแถวครบ expectedCount แถว (นับเฉพาะ data-item ใน names ถ้าระบุ)
 * และทุกแถวมีสถานะสุดท้าย · คืนแถวทั้งหมดของหน้า
 */
export async function waitAllFinal(page: Page, expectedCount: number, timeoutMs = 60_000, names?: string[]): Promise<Row[]> {
  const deadline = Date.now() + timeoutMs;
  const wanted = names ? new Set(names) : null;
  let last: Row[] = [];
  while (Date.now() < deadline) {
    await page.goto('/results');
    if (expectedCount > 0) {
      await page.locator('[data-testid="result-row"]').first().waitFor({ state: 'attached', timeout: 10_000 }).catch(() => undefined);
    }
    last = await readAllRows(page);
    const relevant = wanted ? last.filter((row) => wanted.has(row.item || '')) : last;
    if (relevant.length >= expectedCount && relevant.every((row) => FINAL_STATUSES.includes(row.status || ''))) return last;
    await page.waitForTimeout(1_000);
  }
  const relevant = wanted ? last.filter((row) => wanted.has(row.item || '')) : last;
  throw new Error(`waitAllFinal timeout: ${relevant.length}/${expectedCount} rows, statuses=${JSON.stringify(relevant.map((r) => r.status))}`);
}

/** เปิด context ใหม่ (cookie แยก) แล้วล็อกอิน */
export async function loginInNewContext(browser: Browser, baseURL: string | undefined, username: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: { width: 960, height: 540 } });
  const page = await context.newPage();
  await login(page, username);
  return page;
}

/** เปลี่ยนผู้ใช้ในหน้าเดิม (ล้าง cookie แล้วล็อกอินใหม่) */
export async function switchUser(page: Page, username: string): Promise<void> {
  await page.context().clearCookies();
  await login(page, username);
}

export interface LogLine {
  requestId: string;
  time: number;
  upstream: string;
  status: number;
  tag: string;
  raw: string;
}

export function logLineCount(): number {
  return fs.readFileSync(NGINX_LOG, 'utf8').split('\n').filter(Boolean).length;
}

export function readLogLines(fromLine = 0): LogLine[] {
  return fs.readFileSync(NGINX_LOG, 'utf8').split('\n').filter(Boolean).slice(fromLine).map((raw) => {
    const parts = raw.split('|');
    return {
      requestId: parts[0],
      time: Number(parts[1]),
      upstream: parts[2],
      status: Number(parts[5]),
      tag: parts[parts.length - 1],
      raw,
    };
  });
}

/** รอให้ล็อกมีบรรทัดของ request_id ที่ระบุครบ (ล็อกเขียนช้ากว่าคำตอบเล็กน้อย) */
export async function waitLogFor(page: Page, requestIds: string[], fromLine = 0, timeoutMs = 10_000): Promise<LogLine[]> {
  const deadline = Date.now() + timeoutMs;
  const wanted = new Set(requestIds);
  let lines: LogLine[] = [];
  while (Date.now() < deadline) {
    lines = readLogLines(fromLine).filter((line) => wanted.has(line.requestId));
    if (new Set(lines.map((line) => line.requestId)).size >= wanted.size) return lines;
    await page.waitForTimeout(500);
  }
  return lines;
}

export const IP_PORT = /^\d{1,3}(?:\.\d{1,3}){3}:\d+$/;
