import { expect, test, type Page } from '@playwright/test';
import { dispatcher, reset, sendBatchViaApi } from '../lib/api';
import { login } from '../lib/ui';
import { countItems, expectUiRejected, sendUi, seqNames, uploadFile, waitAllFinal } from '../lib/groupb';

/** ส่งชุดผ่าน UI ที่ควรถูกรับ แล้วตรวจจำนวนแถวที่เพิ่ม */
async function expectAccepted(page: Page, names: string[], urgent = false) {
  const before = await countItems(page.request);
  const result = await sendUi(page, names, urgent);
  expect(result.status, `${names.length} files accepted (2xx)`).toBeGreaterThanOrEqual(200);
  expect(result.status).toBeLessThan(300);
  expect(await countItems(page.request), `S-COUNT +${names.length}`).toBe(before + names.length);
}

/** ส่งชุดผ่าน UI ที่ควรถูกปฏิเสธ (submit-error) และยิงซ้ำผ่าน API ต้องได้ 4xx ที่ไม่ใช่ 429 · ไม่มีแถวใหม่ */
async function expectRejected(page: Page, names: string[], urgent = false) {
  const before = await countItems(page.request);
  const ui = await expectUiRejected(page, names, urgent);
  expect(await countItems(page.request), 'S-COUNT +0 หลังส่งผ่าน UI').toBe(before);
  const api = await sendBatchViaApi(page.request, names.map(uploadFile), urgent);
  const status = api.response.status();
  expect(status, `API ${names.join(' ')} → 4xx`).toBeGreaterThanOrEqual(400);
  expect(status).toBeLessThan(500);
  expect(status, 'ไม่ใช่ 429').not.toBe(429);
  expect(await countItems(page.request), 'S-COUNT +0 หลังส่งผ่าน API').toBe(before);
  return { uiStatus: ui.status, uiError: ui.error, apiStatus: status };
}

test.describe('กลุ่ม B · การส่งชุด G1–G3', () => {
  test.beforeEach(async ({ page, request, baseURL }) => {
    await reset(request, baseURL);
    await dispatcher(request, false, baseURL);
    await login(page, 'staff1');
  });

  test('TC-G1-1 G1 ขนาดชุด 0 · 1 · 2 · 29 · 30 · 31', async ({ page }) => {
    await expectRejected(page, []);
    for (const size of [1, 2, 29, 30]) await expectAccepted(page, seqNames('b', 1, size));
    await expectRejected(page, seqNames('b', 1, 31));

    const rows = await waitAllFinal(page, 62, 90_000);
    expect(rows).toHaveLength(62);
    for (const row of rows) expect(row.status, `${row.item} status`).toBe('OK');
  });

  test('TC-G2-1 G2 ขนาดไฟล์ 5,242,879 · 5,242,880 · 5,242,881 ไบต์', async ({ page }) => {
    await expectAccepted(page, ['c5_b0_t0_sz5242879.jpg']);
    await expectAccepted(page, ['c5_b0_t0_sz5242880.jpg']);
    await expectRejected(page, ['c5_b0_t0_sz5242881.jpg']);

    const rows = await waitAllFinal(page, 2);
    expect(rows.map((row) => row.item).sort()).toEqual(['c5_b0_t0_sz5242879.jpg', 'c5_b0_t0_sz5242880.jpg']);
    for (const row of rows) expect(row.status, `${row.item} status`).toBe('OK');
  });

  test('TC-G2-2 G2 ชนิดไฟล์จาก magic bytes · ปฏิเสธทั้งชุด (atomic)', async ({ page }) => {
    await expectAccepted(page, ['c5_b0_t0_png.png']);
    await expectRejected(page, ['c5_b0_t0_fake.jpg', 'c5_b0_t0_b01.jpg', 'c5_b0_t0_b02.jpg']);
    await expectRejected(page, ['c5_b0_t0_gif.gif']);
    await expectRejected(page, ['c5_b0_t0_gif.gif', 'c5_b0_t0_b03.jpg']);

    const rows = await waitAllFinal(page, 1);
    expect(rows.map((row) => row.item)).toEqual(['c5_b0_t0_png.png']);
    expect(rows[0].status).toBe('OK');
  });

  test('TC-G3-1 G3 ชุดด่วน 4 · 5 · 6 และ data-urgent', async ({ page }) => {
    await expectAccepted(page, seqNames('d', 1, 4), true);
    await expectAccepted(page, seqNames('d', 1, 5), true);
    await expectRejected(page, seqNames('d', 1, 6), true);
    await expectAccepted(page, ['c5_b0_t0_b01.jpg']);

    const rows = await waitAllFinal(page, 10);
    expect(rows).toHaveLength(10);
    const urgentRows = rows.filter((row) => row.item?.includes('_d0'));
    const normalRows = rows.filter((row) => row.item === 'c5_b0_t0_b01.jpg');
    expect(urgentRows).toHaveLength(9);
    expect(normalRows).toHaveLength(1);
    for (const row of urgentRows) expect(row.urgent, `${row.item} urgent`).toBe('true');
    expect(normalRows[0].urgent).toBe('false');
    for (const row of rows) expect(row.status, `${row.item} status`).toBe('OK');
  });
});
