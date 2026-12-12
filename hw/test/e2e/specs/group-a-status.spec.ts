import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { reset } from '../lib/api';
import { fixturePath } from '../lib/fixtures';
import { login, readRowData, sendBatchViaUi, waitForFinalResult } from '../lib/ui';

type Item = Record<string, unknown>;

const cases = [
  { id: 'TC-R1-1', title: 'c15_b0_t0 → OK', files: ['c15_b0_t0.jpg'], statuses: ['OK'], answers: [[15, 0, 0]] },
  { id: 'TC-R1-2', title: 'c16_b0_t0 → WARN', files: ['c16_b0_t0.jpg'], statuses: ['WARN'], answers: [[16, 0, 0]] },
  { id: 'TC-R1-3', title: 'c17_b0_t0 → WARN', files: ['c17_b0_t0.jpg'], statuses: ['WARN'], answers: [[17, 0, 0]] },
  { id: 'TC-R1-4', title: 'c30_b0_t0 → WARN', files: ['c30_b0_t0.jpg'], statuses: ['WARN'], answers: [[30, 0, 0]] },
  { id: 'TC-R1-5', title: 'c31_b0_t0 → ALERT', files: ['c31_b0_t0.jpg'], statuses: ['ALERT'], answers: [[31, 0, 0]] },
  { id: 'TC-R1-6', title: 'c32_b0_t0 → ALERT', files: ['c32_b0_t0.jpg'], statuses: ['ALERT'], answers: [[32, 0, 0]] },
  { id: 'TC-R2-1', title: 'c7_b3_t0 → OK', files: ['c7_b3_t0.jpg'], statuses: ['OK'], answers: [[7, 3, 0]] },
  { id: 'TC-R2-2', title: 'c6_b4_t0 → OK', files: ['c6_b4_t0.jpg'], statuses: ['OK'], answers: [[6, 4, 0]] },
  { id: 'TC-R2-3', title: 'c5_b5_t0 → WARN', files: ['c5_b5_t0.jpg'], statuses: ['WARN'], answers: [[5, 5, 0]] },
  { id: 'TC-R2-4', title: 'T=0 และ T=1 → OK · WARN', files: ['c0_b0_t0.jpg', 'c0_b1_t0.jpg'], statuses: ['OK', 'WARN'], answers: [[0, 0, 0], [0, 1, 0]] },
  { id: 'TC-R3-1', title: 'c9_b0_t7 → WARN', files: ['c9_b0_t7.jpg'], statuses: ['WARN'], answers: [[9, 0, 7]] },
  { id: 'TC-R3-2', title: 'c8_b0_t8 → ALERT', files: ['c8_b0_t8.jpg'], statuses: ['ALERT'], answers: [[8, 0, 8]] },
  { id: 'TC-R3-3', title: 'c7_b0_t9 → ALERT', files: ['c7_b0_t9.jpg'], statuses: ['ALERT'], answers: [[7, 0, 9]] },
  { id: 'TC-R4-1', title: '640×319 → INVALID', files: ['c5_b0_t0_s319.jpg'], statuses: ['INVALID'], answers: [[5, 0, 0]], dimensions: [[640, 319]] },
  { id: 'TC-R4-2', title: '640×320 → OK', files: ['c5_b0_t0_s320.jpg'], statuses: ['OK'], answers: [[5, 0, 0]], dimensions: [[640, 320]] },
  { id: 'TC-R4-3', title: '640×321 → OK', files: ['c5_b0_t0_s321.jpg'], statuses: ['OK'], answers: [[5, 0, 0]], dimensions: [[640, 321]] },
  { id: 'TC-R4-4', title: 'ภาพแนวตั้งและ PNG: INVALID · OK · INVALID', files: ['c5_b0_t0_p319.jpg', 'c5_b0_t0_p320.jpg', 'c5_b0_t0_s319.png'], statuses: ['INVALID', 'OK', 'INVALID'], answers: [[5, 0, 0], [5, 0, 0], [5, 0, 0]], dimensions: [[319, 640], [320, 640], [640, 319]] },
  { id: 'TC-PRI-1', title: 'c2_b0_t8_s319 → INVALID', files: ['c2_b0_t8_s319.jpg'], statuses: ['INVALID'], answers: [[2, 0, 8]], dimensions: [[640, 319]] },
  { id: 'TC-PRI-2', title: 'ชน R3+R2 · R1+R2 · R1+R2+R3', files: ['c2_b0_t8.jpg', 'c9_b0_t7.jpg', 'c11_b10_t10.jpg'], statuses: ['ALERT', 'WARN', 'ALERT'], answers: [[2, 0, 8], [9, 0, 7], [11, 10, 10]] },
  { id: 'TC-MOCK-1', title: 'photo.jpg → ค่าเริ่มต้น c5_b0_t0 → OK', files: ['photo.jpg'], statuses: ['OK'], answers: [[5, 0, 0]] },
  { id: 'TC-MOCK-2', title: 'ส่วนต่อท้ายและค่าเกิน 999 → WARN · OK', files: ['c16_b0_t0_a.jpg', 'c1000_b0_t0.jpg'], statuses: ['WARN', 'OK'], answers: [[16, 0, 0], [5, 0, 0]] },
] as const;

function collectItems(payload: unknown): Item[] {
  if (Array.isArray(payload)) return payload.filter((value): value is Item => Boolean(value) && typeof value === 'object');
  if (!payload || typeof payload !== 'object') return [];
  const record = payload as Record<string, unknown>;
  for (const key of ['items', 'data', 'results']) {
    if (Array.isArray(record[key])) return collectItems(record[key]);
  }
  return [];
}

function itemName(item: Item): string | undefined {
  for (const key of ['item', 'filename', 'fileName', 'name', 'file']) {
    if (typeof item[key] === 'string') return item[key] as string;
  }
  return undefined;
}

async function getApiItem(page: Page, name: string): Promise<Item> {
  const response = await page.request.get('/api/items');
  expect(response.ok(), `GET /api/items for ${name} returned HTTP ${response.status()}`).toBeTruthy();
  const items = collectItems(await response.json());
  const item = items.find((entry) => itemName(entry) === name);
  expect(item, `GET /api/items contains ${name}`).toBeTruthy();
  return item!;
}

function apiNumber(item: Item, key: string): number | undefined {
  const direct = item[key];
  if (typeof direct === 'number') return direct;
  if (typeof direct === 'string' && direct.trim() !== '' && Number.isFinite(Number(direct))) return Number(direct);
  const answer = item.answer;
  if (answer && typeof answer === 'object') {
    const value = (answer as Record<string, unknown>)[key];
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

async function assertGeneral(page: Page, filename: string, status: string, answer: readonly number[], dimensions?: readonly number[]) {
  const row = await waitForFinalResult(page, filename);
  const data = await readRowData(row);
  expect(data.status, `${filename} status`).toBe(status);
  expect(data['original-status'], `${filename} original status`).toBe(status);
  expect(data.attempts, `${filename} attempts`).toBe('1');
  expect(data.urgent, `${filename} urgent`).toBe('false');
  expect(data.unit, `${filename} unit`).toBe('U1');
  expect(Number(data.seq), `${filename} sequence`).toBeGreaterThanOrEqual(1);
  expect(data.upstream, `${filename} upstream`).toMatch(/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/);
  expect(data['request-id'], `${filename} request id`).toMatch(/^[a-fA-F0-9]{32}$/);

  const item = await getApiItem(page, filename);
  for (const [index, key] of ['car', 'bus', 'truck'].entries()) {
    expect(apiNumber(item, key), `${filename} API ${key}`).toBe(answer[index]);
  }
  if (dimensions) {
    expect(apiNumber(item, 'width'), `${filename} API width`).toBe(dimensions[0]);
    expect(apiNumber(item, 'height'), `${filename} API height`).toBe(dimensions[1]);
  }
}

test.describe('กลุ่ม A · กติกาสถานะ R1–R4 · G7 · mock', () => {
  test.beforeEach(async ({ page, request, baseURL }) => {
    await reset(request, baseURL);
    await login(page, 'staff1');
  });

  for (const scenario of cases) {
    test(`${scenario.id} ${scenario.title}`, async ({ page }) => {
      for (const filename of scenario.files) {
        await sendBatchViaUi(page, [fixturePath(filename) as string]);
      }

      for (const [index, filename] of scenario.files.entries()) {
        await assertGeneral(
          page,
          filename,
          scenario.statuses[index],
          scenario.answers[index],
          'dimensions' in scenario ? scenario.dimensions[index] : undefined,
        );
      }
    });
  }
});
