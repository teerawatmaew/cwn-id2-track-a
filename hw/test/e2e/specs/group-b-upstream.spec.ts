import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { dispatcher, reset } from '../lib/api';
import { showEvidence } from '../lib/evidence';
import { login } from '../lib/ui';
import {
  IP_PORT, fixtureFile, logLineCount, loginInNewContext, readLogLines, sendUi, seqNames, switchUser, waitAllFinal, waitLogFor,
} from '../lib/groupb';

const NGINX_DETECT = 'http://localhost:8080/v1/detect';
const APP_DIR = process.env.E2E_APP_DIR ?? '/workspace/plans/roadcount/app';

async function upstreamRows(page: Page) {
  return page.getByTestId('upstream-row').evaluateAll((elements) => elements.map((element) => ({
    upstream: element.getAttribute('data-upstream'),
    state: element.getAttribute('data-state'),
    count: Number(element.getAttribute('data-count')),
  })));
}

/** POST :8080/v1/detect แบบ multipart field "file" พร้อม header ที่กำหนด */
async function detect(page: Page, headers: Record<string, string>, filename = 'c7_b3_t0.jpg') {
  const response = await page.request.post(NGINX_DETECT, {
    headers,
    multipart: { file: { name: filename, mimeType: 'image/jpeg', buffer: fs.readFileSync(fixtureFile(filename)) } },
  });
  const text = await response.text();
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: response.status(), headers: response.headers(), body: json };
}

test.describe('กลุ่ม B · telemetry · security · upstream · failover', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    await reset(request, baseURL);
  });

  test.afterEach(async ({ request, baseURL }) => {
    await dispatcher(request, false, baseURL);
  });

  test('TC-TEL-1 /telemetry นับคิวปกติสด · อัปเดตเอง · ชื่อ upstream ตรง X-Upstream', async ({ page, request, baseURL, browser }, testInfo) => {
    await dispatcher(request, true, baseURL);
    const logStart = logLineCount();
    // แท็บ admin1 (วิดีโอหลัก) เปิด /telemetry ค้างไว้ · แท็บ staff1 แยก context
    await login(page, 'admin1');
    await page.goto('/telemetry');
    const pending = page.getByTestId('telemetry-pending');
    await expect(pending).toHaveText('0');
    const staff1 = await loginInNewContext(browser, baseURL, 'staff1');
    try {
      expect((await sendUi(staff1, seqNames('b', 1, 5))).status).toBeLessThan(300);
      expect((await sendUi(staff1, seqNames('d', 1, 2), true)).status).toBeLessThan(300);
      await expect(pending, 'pending = 5 ภายใน 4 วินาทีโดยไม่ reload').toHaveText('5', { timeout: 4_000 });

      await dispatcher(request, false, baseURL);
      await expect(pending, 'pending = 0 ภายใน 10 วินาทีหลังเปิด Dispatcher').toHaveText('0', { timeout: 10_000 });

      const rows = await waitAllFinal(staff1, 7);
      await expect.poll(async () => (await upstreamRows(page)).reduce((sum, row) => sum + row.count, 0), {
        message: 'ผลรวม data-count = 7', timeout: 10_000,
      }).toBe(7);
      const upstreams = await upstreamRows(page);
      expect(upstreams, 'upstream-row 2 แถว').toHaveLength(2);
      for (const row of upstreams) expect(row.state, `${row.upstream} data-state`).toBe('up');

      // result-row: data-upstream เป็น ip:port และตรงช่อง upstream ของบรรทัดล็อก request_id เดียวกัน
      const lines = await waitLogFor(page, rows.map((row) => row['request-id']!), logStart);
      const perIp: Record<string, number> = {};
      for (const row of rows) {
        expect(row.upstream, `${row.item} data-upstream`).toMatch(IP_PORT);
        const matched = lines.filter((line) => line.requestId === row['request-id']);
        expect(matched, `${row.item} พบในล็อก 1 บรรทัด`).toHaveLength(1);
        expect(matched[0].status).toBe(200);
        expect(matched[0].upstream, `${row.item} upstream ตรงล็อก`).toBe(row.upstream);
        perIp[matched[0].upstream] = (perIp[matched[0].upstream] || 0) + 1;
      }
      // upstream-row: data-count แต่ละแถวเท่าจำนวนคำขอ 200 ของ upstream หนึ่งในล็อก (จับคู่ตามจำนวน ไม่เทียบ string ข้ามตาราง)
      expect(upstreams.map((row) => row.count).sort(), 'data-count ↔ ล็อกแยกตาม upstream')
        .toEqual([...Object.values(perIp), ...Array(Math.max(0, 2 - Object.keys(perIp).length)).fill(0)].sort());

      const nonIpNames = upstreams.filter((row) => !IP_PORT.test(row.upstream || '')).map((row) => row.upstream);
      if (nonIpNames.length) {
        testInfo.annotations.push({ type: 'Q-1', description: `upstream-row ใช้ชื่อ ${nonIpNames.join(', ')} ไม่ใช่ ip:port (ไม่นับเป็น fail)` });
      }
      await page.waitForTimeout(800);
    } finally {
      await staff1.context().close();
    }
  });

  test('TC-SEC-1 NGINX ตรวจ Authorization: Bearer · X-Request-Id/X-Upstream ตรงกับล็อกและแถวผล', async ({ page, request, baseURL }) => {
    await dispatcher(request, false, baseURL);
    const logStart = logLineCount();
    const noHeader = await detect(page, {});
    const wrong = await detect(page, { Authorization: 'Bearer wrong' });
    const apiKeyOnly = await detect(page, { 'X-API-Key': 'hw-mock-key' });
    const ok = await detect(page, { Authorization: 'Bearer hw-mock-key' });
    const requestId = ok.headers['x-request-id'];
    const upstream = ok.headers['x-upstream'];
    const okLines = await waitLogFor(page, [requestId], logStart);

    await showEvidence(page, 'TC-SEC-1 · POST :8080/v1/detect', {
      '(ก) ไม่มี header': noHeader.status,
      '(ข) Bearer wrong': wrong.status,
      '(ค) X-API-Key อย่างเดียว': apiKeyOnly.status,
      '(ง) Bearer hw-mock-key': { status: ok.status, 'X-Request-Id': requestId, 'X-Upstream': upstream, body: ok.body },
      'บรรทัดล็อก': okLines.map((line) => line.raw),
    });
    expect(noHeader.status, '(ก)').toBe(401);
    expect(wrong.status, '(ข)').toBe(401);
    expect(apiKeyOnly.status, '(ค)').toBe(401);
    expect(ok.status, '(ง)').toBe(200);
    expect((ok.body as Record<string, unknown>).answer).toEqual({ car: 7, bus: 3, truck: 0 });
    expect(requestId).toMatch(/^[0-9a-f]{32}$/i);
    expect(upstream).toMatch(IP_PORT);
    expect(okLines, 'ล็อกมีบรรทัด request_id เดียวกัน').toHaveLength(1);
    expect(okLines[0].status).toBe(200);
    expect(okLines[0].upstream).toBe(upstream);

    await login(page, 'staff1');
    expect((await sendUi(page, ['c7_b3_t0.jpg'])).status).toBeLessThan(300);
    const [row] = await waitAllFinal(page, 1);
    expect(row.status).toBe('OK');
    const webLines = (await waitLogFor(page, [row['request-id']!], logStart)).filter((line) => line.requestId === row['request-id']);
    expect(webLines, 'data-request-id พบในล็อก 1 บรรทัด').toHaveLength(1);
    expect(webLines[0].status).toBe(200);
    expect(webLines[0].upstream, 'ช่อง upstream = data-upstream').toBe(row.upstream);
  });

  test('TC-LB-1 V15 กระจาย 2 upstream + ความเร็วชุด 30 ภาพ ≤ 60 วินาที', async ({ page, request, baseURL }) => {
    await dispatcher(request, false, baseURL);
    await login(page, 'staff1');
    const logStart = logLineCount();
    const files = seqNames('lb', 1, 30);
    const started = Date.now();
    expect((await sendUi(page, files)).status).toBeLessThan(300);
    const rows = await waitAllFinal(page, 30, 60_000);
    const elapsed = (Date.now() - started) / 1000;
    expect(elapsed, 'เวลาถึงสถานะสุดท้ายครบ (วินาที)').toBeLessThanOrEqual(60);

    expect(rows).toHaveLength(30);
    for (const row of rows) {
      expect(row.status, `${row.item} status`).toBe('OK');
      expect(row.attempts, `${row.item} attempts`).toBe('1');
    }
    expect(rows.map((row) => Number(row.seq)).sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(new Set(rows.map((row) => row.upstream)).size, 'data-upstream 2 ค่า').toBe(2);

    const tag = await page.getByTestId('build-stamp').getAttribute('data-student-tag')
      || (await page.getByTestId('build-stamp').innerText()).split(' · ')[0];
    await switchUser(page, 'admin1');
    await page.goto('/telemetry');
    await expect(page.getByTestId('telemetry-pending')).toHaveText('0');
    await expect.poll(async () => (await upstreamRows(page)).reduce((sum, row) => sum + row.count, 0), { timeout: 10_000 }).toBe(30);
    const upstreams = await upstreamRows(page);
    expect(upstreams).toHaveLength(2);
    for (const row of upstreams) expect(row.count, `${row.upstream} data-count`).toBeGreaterThan(0);

    await waitLogFor(page, rows.map((row) => row['request-id']!), logStart);
    const newOk = readLogLines(logStart).filter((line) => line.status === 200);
    expect(newOk.length, 'บรรทัดล็อกใหม่ status 200').toBeGreaterThanOrEqual(30);
    expect(new Set(newOk.map((line) => line.upstream)).size, 'ล็อก upstream 2 ที่อยู่').toBe(2);
    for (const line of newOk) expect(line.tag, 'tag ในล็อกตรง build-stamp').toBe(tag);
    await page.waitForTimeout(800);
  });

  // ต้องเป็นข้อสุดท้ายของกลุ่ม B
  test('TC-FO-1 V16 Failover: หยุด mock-ai-1 แล้วส่ง 20 ภาพ', async ({ page, request, baseURL }) => {
    test.setTimeout(240_000);
    await dispatcher(request, false, baseURL);
    try {
      execSync(`cd ${APP_DIR} && docker compose stop mock-ai-1`, { stdio: 'pipe' });
      await page.waitForTimeout(10_000);
      await login(page, 'staff1');
      const files = seqNames('fo', 1, 20);
      const started = Date.now();
      expect((await sendUi(page, files)).status).toBeLessThan(300);
      const rows = await waitAllFinal(page, 20, 60_000);
      expect((Date.now() - started) / 1000, 'ครบ 20 แถวภายใน 60 วินาที').toBeLessThanOrEqual(60);
      expect(rows).toHaveLength(20);
      for (const row of rows) {
        expect(row.status, `${row.item} status`).toBe('OK');
        expect(Number(row.attempts), `${row.item} attempts`).toBeLessThanOrEqual(3);
      }
      expect(new Set(rows.map((row) => row.upstream)).size, 'data-upstream 1 ค่า').toBe(1);

      await switchUser(page, 'admin1');
      await page.goto('/telemetry');
      await expect.poll(async () => {
        const upstreams = await upstreamRows(page);
        return upstreams.map((row) => `${row.upstream}=${row.state}`).sort().join(' ');
      }, { message: 'mock-ai-1 down · อีกแถว up', timeout: 35_000 }).toBe('mock-ai-0=up mock-ai-1=down');
    } finally {
      execSync(`cd ${APP_DIR} && docker compose start mock-ai-1`, { stdio: 'pipe' });
      await reset(request, baseURL);
      await dispatcher(request, false, baseURL);
    }

    // หลังเปิดคืน: รอ NGINX เห็น upstream ทั้งสองตัว แล้วตรวจการกระจายจาก 10 แถว UI
    await expect.poll(async () => {
      const seen = new Set<string>();
      for (let i = 0; i < 2; i += 1) {
        const result = await detect(page, { Authorization: 'Bearer hw-mock-key' }, 'c5_b0_t0.jpg');
        if (result.status === 200) seen.add(result.headers['x-upstream']);
      }
      return seen.size;
    }, { message: 'NGINX กลับมาเห็น 2 upstream', timeout: 60_000, intervals: [2_000] }).toBe(2);
    // NGINX แต่ละ worker จำ "upstream ล้ม" แยกกันนาน fail_timeout=10s: รอเกินช่วงนั้นก่อนส่ง 10 รายการ
    // (รอบ 15 ธ.ค. ส่งเร็วเกินไป worker บางตัวยังข้าม mock-ai-1 จึงได้ upstream เดียว)
    await page.waitForTimeout(11_000);
    await switchUser(page, 'staff1');
    expect((await sendUi(page, seqNames('fo', 1, 10))).status).toBeLessThan(300);
    const after = await waitAllFinal(page, 10);
    expect(after).toHaveLength(10);
    for (const row of after) expect(row.status, `${row.item} หลังเปิดคืน`).toBe('OK');
    expect(new Set(after.map((row) => row.upstream)).size, 'หลังเปิดคืน 2 upstream จาก 10 แถว').toBe(2);
  });
});
