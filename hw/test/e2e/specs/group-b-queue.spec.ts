import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { dispatcher, reset, sendBatchViaApi } from '../lib/api';
import { showEvidence } from '../lib/evidence';
import { login } from '../lib/ui';
import {
  apiItems, countItems, expectUiRejected, logLineCount, loginInNewContext, readAllRows, readLogLines,
  sendUi, seqNames, switchUser, uploadFile, waitAllFinal, type Row,
} from '../lib/groupb';

const bySeq = (rows: Row[]) => [...rows].sort((a, b) => Number(a.seq) - Number(b.seq));

async function sendApiOk(request: APIRequestContext, names: string[], urgent = false) {
  const { response, body } = await sendBatchViaApi(request, names.map(uploadFile), urgent);
  expect(response.status(), `API ${names.length} files (${urgent ? 'urgent' : 'normal'}) → 2xx: ${body}`).toBeLessThan(300);
  expect(response.status()).toBeGreaterThanOrEqual(200);
}

/** เติมคิวปกติ (Dispatcher หยุด) ด้วยชุด b01…b30 สลับ staff1/staff2 จนครบ total รายการ */
async function fillNormalQueue(staff1: APIRequestContext, staff2: APIRequestContext, total: number) {
  let sent = 0;
  let turn = 0;
  while (sent < total) {
    const size = Math.min(30, total - sent);
    await sendApiOk(turn % 2 === 0 ? staff1 : staff2, seqNames('b', 1, size));
    sent += size;
    turn += 1;
  }
}

test.describe('กลุ่ม B · คิว Dispatcher G4–G6', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    await reset(request, baseURL);
  });

  test.afterEach(async ({ request, baseURL }) => {
    await dispatcher(request, false, baseURL);
  });

  test('TC-G4-1 G4 ลำดับ 4 : 1 (V9) และกรณีไม่มีปกติรอ · สถานะ Outbox ก่อนหยิบ', async ({ page, request, baseURL }) => {
    // (1) หยุด → ปกติ 10 → ด่วน 5 → ด่วน 5 → ตรวจขณะหยุด → เปิด → ตรวจ data-seq ทุกตำแหน่ง
    await dispatcher(request, true, baseURL);
    await login(page, 'staff1');
    const normal = seqNames('n', 1, 10);
    const urgentA = seqNames('u', 1, 5);
    const urgentB = seqNames('u', 6, 10);
    for (const [names, urgent] of [[normal, false], [urgentA, true], [urgentB, true]] as const) {
      const result = await sendUi(page, [...names], urgent);
      expect(result.status, `ส่ง ${names[0]}… ถูกรับ`).toBeLessThan(300);
    }

    await page.goto('/results');
    await expect(page.getByTestId('result-row')).toHaveCount(20, { timeout: 30_000 });
    const queued = await readAllRows(page);
    for (const row of queued) {
      expect(row.status, `${row.item} ขณะหยุด`).toBe('QUEUED');
      expect(row.seq, `${row.item} data-seq ขณะหยุด`).toBe('');
      expect(row.attempts, `${row.item} data-attempts ขณะหยุด`).toBe('0');
    }

    await dispatcher(request, false, baseURL);
    const rows = bySeq(await waitAllFinal(page, 20));
    const expectedOrder = [
      ...urgentA.slice(0, 4), normal[0], urgentA[4], ...urgentB.slice(0, 3), normal[1], ...urgentB.slice(3), ...normal.slice(2),
    ];
    expect(rows.map((row) => Number(row.seq)), 'seq ไม่ซ้ำและต่อเนื่อง 1…20').toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    for (const [index, name] of expectedOrder.entries()) {
      expect(rows[index].item, `data-seq ${index + 1}`).toBe(name);
    }
    // ไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ · ด่วนทุกแถวถูกหยิบก่อน n03
    let run = 0;
    let normalsLeft = normal.length;
    for (const row of rows) {
      if (row.urgent === 'true') {
        run += 1;
        if (normalsLeft > 0) expect(run, `ด่วนติดกันที่ seq ${row.seq}`).toBeLessThanOrEqual(4);
      } else {
        run = 0;
        normalsLeft -= 1;
      }
    }
    const n03Seq = Number(rows.find((row) => row.item === normal[2])!.seq);
    for (const row of rows.filter((r) => r.urgent === 'true')) expect(Number(row.seq)).toBeLessThan(n03Seq);
    for (const row of rows) expect(row.status, `${row.item} status`).toBe('OK');

    // (2) ไม่มีปกติรอ: ด่วน 5 + ด่วน 5 → seq 1…10 = u01…u10
    await reset(request, baseURL);
    await dispatcher(request, true, baseURL);
    for (const names of [urgentA, urgentB]) {
      const result = await sendUi(page, names, true);
      expect(result.status, `ส่ง ${names[0]}… ถูกรับ`).toBeLessThan(300);
    }
    await dispatcher(request, false, baseURL);
    const urgentRows = bySeq(await waitAllFinal(page, 10));
    expect(urgentRows.map((row) => row.item), 'data-seq 1…10 = u01…u10').toEqual([...urgentA, ...urgentB]);
    expect(urgentRows.map((row) => Number(row.seq))).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
  });

  test('TC-G5-1 G5 ลองซ้ำ ≤ 3 ครั้ง: ok · fail2 · poison · ส่ง poison ซ้ำ', async ({ page, request, baseURL }) => {
    await dispatcher(request, false, baseURL);
    await login(page, 'staff1');
    const logStart = logLineCount();
    const files = ['c5_b0_t0_ok.jpg', 'c5_b0_t0_fail2.jpg', 'c5_b0_t0_poison.jpg'];
    expect((await sendUi(page, files)).status).toBeLessThan(300);

    const rows = await waitAllFinal(page, 3, 90_000);
    const row = (name: string) => rows.find((r) => r.item === name)!;
    expect([row(files[0]).status, row(files[0]).attempts], 'ok').toEqual(['OK', '1']);
    expect([row(files[1]).status, row(files[1]).attempts], 'fail2').toEqual(['OK', '3']);
    expect([row(files[2]).status, row(files[2]).attempts], 'poison').toEqual(['ERROR', '3']);

    await page.waitForTimeout(1_000);
    const newLines = readLogLines(logStart);
    expect(newLines.length, 'บรรทัดล็อกใหม่ของชุดแรก').toBe(7);
    expect(newLines.filter((line) => line.status === 500).length, 'status 500').toBe(5);

    const firstPoison = { ...row(files[2]) };
    expect((await sendUi(page, [files[2]])).status).toBeLessThan(300);
    const after = await waitAllFinal(page, 4, 90_000);
    const poisonRows = after.filter((r) => r.item === files[2]);
    expect(poisonRows, '2 แถว data-item เดียวกัน').toHaveLength(2);
    const second = poisonRows.find((r) => r.seq !== firstPoison.seq)!;
    expect(second, 'แถว poison ใหม่มี seq ใหม่').toBeTruthy();
    expect([second.status, second.attempts]).toEqual(['ERROR', '3']);
    expect(Number(second.seq)).toBeGreaterThan(Math.max(...rows.map((r) => Number(r.seq))));
    expect(poisonRows.find((r) => r.seq === firstPoison.seq), 'แถวเดิมไม่เปลี่ยน').toEqual(firstPoison);

    const errorItems = (await apiItems(page.request)).filter((item) => item.status === 'ERROR');
    expect(errorItems).toHaveLength(2);
    for (const item of errorItems) {
      expect(typeof item.lastError === 'string' && item.lastError.trim() !== '', `lastError ของ ${item.filename}`).toBeTruthy();
    }
  });

  test('TC-G6-1 G6 คิวปกติ 199 · 200 · 201 → 429 Retry-After: 60 · ด่วนยังรับ (V11)', async ({ page, request, baseURL, browser }) => {
    await dispatcher(request, true, baseURL);
    await login(page, 'staff1');
    const staff2 = await loginInNewContext(browser, baseURL, 'staff2');
    try {
      const total = async () => (await countItems(page.request)) + (await countItems(staff2.request));

      await fillNormalQueue(page.request, staff2.request, 199);
      expect(await total(), 'P = 199 รับครบ').toBe(199);
      await sendApiOk(page.request, ['c5_b0_t0_b31.jpg']);
      expect(await total(), 'P = 200 รับ').toBe(200);

      const rejected = await sendBatchViaApi(page.request, [uploadFile('c5_b0_t0_b31.jpg')]);
      expect(rejected.response.status(), 'รายการที่ 201 ผ่าน API').toBe(429);
      expect(rejected.response.headers()['retry-after']).toBe('60');
      const ui = await expectUiRejected(staff2, ['c5_b0_t0_b31.jpg']);
      expect(ui.status, 'รายการที่ 201 ผ่าน UI (staff2)').toBe(429);
      expect(ui.headers['retry-after']).toBe('60');
      expect(await total(), 'S-COUNT ไม่เพิ่มหลัง 429').toBe(200);

      await sendApiOk(page.request, seqNames('d', 1, 5), true);
      expect(await total(), 'ด่วน 5 รับ (+5)').toBe(205);

      const evidence = {
        accepted: '199 → 200 รายการปกติ (2xx)',
        item201Api: { status: rejected.response.status(), retryAfter: rejected.response.headers()['retry-after'], body: rejected.body },
        item201Ui: { status: ui.status, submitError: ui.error },
        urgentAfterFull: '+5 (2xx)',
      };
      await showEvidence(page, 'TC-G6-1 · 429 + Retry-After', evidence);

      await switchUser(page, 'admin1');
      await page.goto('/telemetry');
      await expect(page.getByTestId('telemetry-pending')).toHaveText('200', { timeout: 10_000 });
    } finally {
      await staff2.context().close();
    }
  });

  test('TC-G6-2 G6 สูตร Retry-After ที่ส่วนเกิน 8 · 9 · 16 · 17', async ({ page, request, baseURL, browser }) => {
    await dispatcher(request, true, baseURL);
    await login(page, 'staff1');
    const staff2 = await loginInNewContext(browser, baseURL, 'staff2');
    const evidence: Record<string, unknown>[] = [];
    try {
      const total = async () => (await countItems(page.request)) + (await countItems(staff2.request));
      await fillNormalQueue(page.request, staff2.request, 200);
      expect(await total(), 'P = 200').toBe(200);

      for (const [n, retryAfter] of [[8, '60'], [9, '120'], [16, '120'], [17, '180']] as const) {
        const { response, body } = await sendBatchViaApi(page.request, seqNames('b', 1, n).map(uploadFile));
        const count = await total();
        evidence.push({ n, status: response.status(), retryAfter: response.headers()['retry-after'], expectedRetryAfter: retryAfter, count, body });
        expect(response.status(), `n=${n}`).toBe(429);
        expect(response.headers()['retry-after'], `Retry-After n=${n}`).toBe(retryAfter);
        expect(count, `บันทึก 0 แถว n=${n}`).toBe(200);
      }
    } finally {
      await showEvidence(page, 'TC-G6-2 · Retry-After = max(60, ⌈(P+n−200)÷8⌉×60) · P = 200', evidence);
      await staff2.context().close();
    }
  });
});
