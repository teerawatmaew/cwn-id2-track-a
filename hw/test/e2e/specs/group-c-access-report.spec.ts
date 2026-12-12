import { expect, test, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { reset } from '../lib/api';
import { fixturePath } from '../lib/fixtures';
import { login } from '../lib/ui';
import { apiItems, countItems, fixtureFile, loginInNewContext, seqNames, switchUser, uploadFile, waitAllFinal } from '../lib/groupb';

const PASSWORD = 'Hw-test-pass';
const ROLES = ['staff1', 'staff2', 'reviewer1', 'admin1'] as const;
const ROOT = path.resolve(__dirname, '../../..');
const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
const TODAY = `${dateParts.find(p=>p.type==='year')!.value}-${dateParts.find(p=>p.type==='month')!.value}-${dateParts.find(p=>p.type==='day')!.value}`;
const YESTERDAY = (() => { const d = new Date(`${TODAY}T12:00:00+07:00`); d.setDate(d.getDate() - 1); const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d); return `${p.find(x=>x.type==='year')!.value}-${p.find(x=>x.type==='month')!.value}-${p.find(x=>x.type==='day')!.value}`; })();

test.beforeEach(async ({ request, baseURL, page }) => { await reset(request, baseURL); await login(page,'staff1'); });

async function jsonItems(page: Page): Promise<Record<string, any>[]> {
  const response = await page.request.get('/api/items');
  expect(response.ok(), `GET /api/items HTTP ${response.status()}`).toBeTruthy();
  const body = await response.json();
  return Array.isArray(body) ? body : (body.items || body.data || []);
}
function itemName(item: Record<string, any>) { return item.item ?? item.filename ?? item.fileName ?? item.name ?? item.file; }
function itemId(item: Record<string, any>) { return item.id ?? item.itemId ?? item.item_id; }
async function sendPathsUi(page:Page, paths:string[]) { await page.goto('/submit'); await page.getByTestId('submit-files').setInputFiles(paths); const rp=page.waitForResponse(r=>r.url().includes('/api/submit')&&r.request().method()==='POST'); await page.getByTestId('submit-send').click(); return rp; }
async function sendViaApi(page: Page, files: string[]) {
  const boundary = `----t08-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const parts: Buffer[] = [];
  for (const name of files) {
    const f = path.isAbsolute(name) ? {name:path.basename(name),buffer:fs.readFileSync(name),mimeType:'image/jpeg'} : uploadFile(name);
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${f.name}"\r\nContent-Type: ${f.mimeType}\r\n\r\n`), f.buffer, Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  const res = await page.request.post('/api/submit', { data: Buffer.concat(parts), headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` } });
  return res;
}
async function sendFilesUi(page: Page, names: string[]) {
  await page.goto('/submit');
  await page.getByTestId('submit-files').setInputFiles(names.map(fixtureFile));
  const responsePromise = page.waitForResponse(r => r.url().includes('/api/submit') && r.request().method() === 'POST');
  await page.getByTestId('submit-send').click();
  return responsePromise;
}
async function newUser(browser: Browser, baseURL: string | undefined, user: string) { return loginInNewContext(browser, baseURL, user); }
async function finalRows(page: Page, names: string[]) {
  await page.goto('/results');
  const rows=page.locator('[data-testid="result-row"]');
  await expect.poll(()=>rows.count(),{timeout:90_000}).toBeGreaterThanOrEqual(names.length);
  for(const name of names) await expect(page.locator(`[data-testid="result-row"][data-item="${name}"]`)).toHaveAttribute('data-status',/^(OK|WARN|ALERT|INVALID|ERROR)$/, {timeout:90_000});
}
async function sendG9Seed(page: Page) {
  const files = ['c5_b0_t0_b01.jpg','c5_b0_t0_b02.jpg','c5_b0_t0_b03.jpg','c5_b0_t0_b04.jpg','c5_b0_t0_b05.jpg','c5_b0_t0_b06.jpg','c5_b0_t0_b07.jpg','c16_b0_t0.jpg','c16_b0_t0_a.jpg','c31_b0_t0.jpg','c5_b0_t0_s319.jpg','c5_b0_t0_s319.png','c5_b0_t0_p319.jpg','c5_b0_t0_poison.jpg'];
  for (const name of files) await sendFilesUi(page, [name]);
  return files;
}
async function copyWarnFiles(count: number) {
  const dir = path.join(ROOT, 'test/fixtures/gen'); fs.mkdirSync(dir, { recursive: true });
  const source = fs.readFileSync(fixtureFile('c16_b0_t0.jpg'));
  const out: string[] = [];
  for (let i=1;i<=count;i++) { const name = `c16_b0_t0_w${String(i).padStart(2,'0')}.jpg`; fs.writeFileSync(path.join(dir,name),source); out.push(path.join(dir,name)); }
  return out;
}
async function sendPathsViaApi(page: Page, files: string[]) {
  const boundary = `----t08-${Date.now()}-${Math.random().toString(16).slice(2)}`; const chunks: Buffer[]=[];
  for (const full of files) { const name=path.basename(full); chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${name}"\r\nContent-Type: image/jpeg\r\n\r\n`),fs.readFileSync(full),Buffer.from('\r\n')); }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return page.request.post('/api/submit',{data:Buffer.concat(chunks),headers:{'Content-Type':`multipart/form-data; boundary=${boundary}`}});
}
async function uploadByApiBatches(page: Page, names: string[], size=30) {
  for(let i=0;i<names.length;i+=size) { const res=await sendViaApi(page,names.slice(i,i+size)); expect(res.status(),`submit batch ${i}`).toBeLessThan(300); }
}
async function assertBuildStamp(page: Page) {
  const stamp=page.getByTestId('build-stamp'); await expect(stamp).toBeVisible();
  const text=(await stamp.innerText()).toLowerCase();
  expect(text).toContain('hw-2a-'); expect(text).toContain('mock'); expect(text).toMatch(/(?:nogit|\b[a-f0-9]{7}\b)/i);
  const iso=text.match(/20\d\d-\d\d-\d\d[ t]\d\d:\d\d:\d\d(?:\.\d+)?z?/i);
  expect(iso,'build-stamp has UTC timestamp').toBeTruthy();
  const stampTime=Date.parse(iso![0].replace(' ','T').replace(/z?$/i,'Z'));
  expect(Math.abs(Date.now()-stampTime)).toBeLessThanOrEqual(5*60_000);
}

test('TC-LOGIN-1 V1 health · 4 บัญชี · build-stamp · logout', async ({ page, browser, baseURL }) => {
  const health=await page.request.get('/api/health'); expect(health.status()).toBe(200); expect(await health.json()).toEqual({status:'ok'});
  for(const user of ROLES) {
    await page.context().clearCookies(); await login(page,user,PASSWORD);
    await expect(page).toHaveURL(user==='admin1'?/\/telemetry/:user==='reviewer1'?/\/results/:/\/submit/);
    const me=await page.request.get('/api/auth/me'); expect(me.status()).toBe(200); const who=await me.json(); expect(JSON.stringify(who)).toContain(user);
    const cookies=await page.context().cookies(baseURL); const session=cookies.find(c=>/session/i.test(c.name)); expect(session,'session cookie').toBeTruthy(); expect(session!.httpOnly).toBe(true); expect(session!.sameSite).toBe('Lax');
    if(user==='staff1') { await page.context().clearCookies(); await page.goto('/login'); await page.getByTestId('build-stamp').waitFor(); await assertBuildStamp(page); await login(page,user,PASSWORD); }
    const allowedRoutes=user.startsWith('staff')?['/submit','/results']:user==='reviewer1'?['/results','/report']:['/telemetry'];
    for(const route of allowedRoutes) { await page.goto(route); await page.getByTestId('build-stamp').waitFor(); await assertBuildStamp(page); }
    const logout=await page.request.post('/api/auth/logout'); expect(logout.status()).toBeLessThan(300); const after=await page.request.get('/api/auth/me'); expect(after.status()).toBe(401);
  }
});

test('TC-LOGIN-2 รหัสผิด · ผู้ใช้ไม่มี · ไม่ล็อกอิน', async ({ browser, baseURL }) => {
  const page=await (await browser.newContext({baseURL})).newPage();
  for(const [user,pw] of [['staff1','hw-test-pass'],['staff9',PASSWORD]]) { await page.goto('/login'); await page.getByTestId('login-username').fill(user); await page.getByTestId('login-password').fill(pw); await page.getByTestId('login-submit').click(); await expect(page).toHaveURL(/\/login/); await expect(page.getByTestId('login-error')).toBeVisible(); expect((await page.context().cookies()).length).toBe(0); }
  for(const route of ['/results','/submit']) { const response=await page.goto(route); expect([401,403].includes(response?.status()||0) || new URL(page.url()).pathname==='/login').toBeTruthy(); }
  expect((await page.request.get('/api/items')).status()).toBe(401);
  expect((await page.request.post('/api/submit',{multipart:{urgent:'false'}})).status()).toBe(401);
});

test('TC-G12-1 แยกเขต: staff2 ซ่อน U1 และ reviewer เห็นทั้งคู่', async ({ browser, baseURL }) => {
  const staff1=await newUser(browser,baseURL,'staff1'); await sendFilesUi(staff1,['c5_b0_t0_b01.jpg']);
  const staff2=await newUser(browser,baseURL,'staff2'); await sendFilesUi(staff2,['c5_b0_t0_b02.jpg']);
  await finalRows(staff1,['c5_b0_t0_b01.jpg']); await finalRows(staff2,['c5_b0_t0_b02.jpg']);
  await staff2.goto('/results'); const ui2=await staff2.locator('[data-testid="result-row"]').evaluateAll(es=>es.map(e=>({item:e.getAttribute('data-item'),unit:e.getAttribute('data-unit')})));
  expect(ui2).toEqual([{item:'c5_b0_t0_b02.jpg',unit:'U2'}]); expect((await jsonItems(staff2)).map(itemName)).toEqual(['c5_b0_t0_b02.jpg']);
  await staff1.goto('/results'); expect((await staff1.locator('[data-testid="result-row"]').evaluateAll(es=>es.map(e=>e.getAttribute('data-item'))))).toEqual(['c5_b0_t0_b01.jpg']);
  const reviewer=await newUser(browser,baseURL,'reviewer1'); await reviewer.goto('/results');
  const reviewerRows=reviewer.locator('[data-testid="result-row"]');
  await expect.poll(()=>reviewerRows.count(),{timeout:30_000}).toBe(2);
  const all=await reviewerRows.evaluateAll(es=>es.map(e=>({item:e.getAttribute('data-item'),unit:e.getAttribute('data-unit')})));
  expect(all).toHaveLength(2); expect(new Set(all.map(x=>x.unit))).toEqual(new Set(['U1','U2'])); expect((await jsonItems(reviewer)).length).toBe(2);
});

test('TC-G12-2 เมทริกซ์สิทธิ์หน้าและ API', async ({ browser, baseURL }) => {
  const staff=await newUser(browser,baseURL,'staff1'); await sendFilesUi(staff,['c16_b0_t0.jpg']); await finalRows(staff,['c16_b0_t0.jpg']);
  const reviewer=await newUser(browser,baseURL,'reviewer1'); const target=(await jsonItems(reviewer)).find(x=>itemName(x)==='c16_b0_t0.jpg')!; const id=itemId(target); expect(id).toBeTruthy();
  const cases=[
    {user:'staff1',allowed:['/submit','/results'],denied:['/report','/telemetry'],submit:201,override:403,csv:403},
    {user:'staff2',allowed:['/submit','/results'],denied:['/report','/telemetry'],submit:201,override:403,csv:403},
    {user:'admin1',allowed:['/telemetry'],denied:['/submit','/results','/report'],submit:403,override:403,csv:403},
    {user:'reviewer1',allowed:['/results','/report'],denied:['/submit','/telemetry'],submit:403,override:200,csv:200},
  ];
  for(const c of cases) {
    const p=await newUser(browser,baseURL,c.user);
    for(const r of c.allowed) { await p.goto(r); expect(p.url()).toContain(r); }
    for(const r of c.denied) { const response=await p.goto(r); expect([401,403].includes(response?.status()||0) || new URL(p.url()).pathname==='/login').toBeTruthy(); }
    const submit=await sendViaApi(p,['c5_b0_t0_b01.jpg']); expect(submit.status()).toBe(c.submit);
    const over=await p.request.post(`/api/items/${id}/override`,{data:{status:'OK',reason:'แก้ไขทดสอบสิทธิ์'}}); expect.soft(over.status(),`${c.user} override status; body=${await over.text()}`).toBe(c.override);
    const csv=await p.request.get(`/api/report/csv?date=${TODAY}`); expect.soft(csv.status(),`${c.user} CSV status`).toBe(c.csv);
    if(c.user==='staff1') expect(await p.locator('[data-testid="override-open"]').count()).toBe(0);
  }
  const unchanged=(await jsonItems(reviewer)).find(x=>itemName(x)==='c16_b0_t0.jpg')!; expect(unchanged.status).toBe('OK'); expect(unchanged.originalStatus).toBe('WARN'); expect((await jsonItems(staff)).find(x=>itemName(x)==='c16_b0_t0.jpg')!.status).toBe('OK');
});

test('TC-G8-1 G8 เหตุผล 9 · 10 trim · 11 code point และสถานะเดิม', async ({ page, browser, baseURL }) => {
  for(const n of ['c16_b0_t0.jpg','c17_b0_t0.jpg']) await sendFilesUi(page,[n]); await finalRows(page,['c16_b0_t0.jpg','c17_b0_t0.jpg']);
  await switchUser(page,'reviewer1'); await page.goto('/results');
  const firstRow=page.locator('[data-testid="result-row"][data-item="c16_b0_t0.jpg"]');
  await firstRow.getByTestId('override-open').click(); await page.getByTestId('override-status').selectOption('OK'); await page.getByTestId('override-reason').fill('123456789'); await page.getByTestId('override-submit').click(); await expect(page.getByTestId('override-error')).toBeVisible(); expect(await firstRow.getAttribute('data-status')).toBe('WARN');
  await page.getByRole('button',{name:'ยกเลิก'}).click(); await firstRow.getByTestId('override-open').click(); await page.getByTestId('override-reason').fill('          '); await page.getByTestId('override-submit').click(); await expect(page.getByTestId('override-error')).toBeVisible();
  await page.getByRole('button',{name:'ยกเลิก'}).click();
  const firstItem=(await jsonItems(page)).find(x=>itemName(x)==='c16_b0_t0.jpg')!; const firstId=itemId(firstItem);
  const rejected=await page.request.post(`/api/items/${firstId}/override`,{data:{status:'OK',reason:'123456789'}}); expect(rejected.status()).toBeGreaterThanOrEqual(400);
  await firstRow.getByTestId('override-open').click(); await page.getByTestId('override-reason').fill('  1234567890  ');
  const editedAtRequest=Date.now(); const overrideResponse=page.waitForResponse(r=>r.url().includes(`/api/items/${firstId}/override`)&&r.request().method()==='POST');
  await page.getByTestId('override-submit').click(); const overrideResult=await overrideResponse; expect(overrideResult.ok(),`override API HTTP ${overrideResult.status()}`).toBeTruthy();
  const historyResponse=await overrideResult.json(); const history=historyResponse.item ?? historyResponse; expect(history.editedBy,JSON.stringify(historyResponse)).toBe('reviewer1'); expect(typeof history.editedAt).toBe('string'); expect(Number.isFinite(Date.parse(history.editedAt))).toBe(true); expect(Math.abs(Date.now()-Date.parse(history.editedAt))).toBeLessThanOrEqual(60_000); expect(Math.abs(Date.parse(history.editedAt)-editedAtRequest)).toBeLessThanOrEqual(60_000); expect(history.reason).toBe('1234567890'); expect(history.statusBefore).toBe('WARN');
  await expect(firstRow).toHaveAttribute('data-status','OK'); await expect(firstRow).toHaveAttribute('data-original-status','WARN');
  const second=page.locator('[data-testid="result-row"][data-item="c17_b0_t0.jpg"]'); await second.getByTestId('override-open').click(); await page.getByTestId('override-status').selectOption('OK'); await page.getByTestId('override-reason').fill('นับรถบัสเกิน'); await page.getByTestId('override-submit').click(); await expect(second).toHaveAttribute('data-status','OK'); await expect(second).toHaveAttribute('data-original-status','WARN'); await page.reload(); await expect(firstRow).toHaveAttribute('data-status','OK'); await expect(second).toHaveAttribute('data-status','OK');
  const after=await jsonItems(page); const apiFirst=after.find(x=>itemName(x)==='c16_b0_t0.jpg')!; expect(apiFirst.status).toBe('OK'); expect(apiFirst.originalStatus).toBe('WARN');
});

test('TC-G9-1 รายงานรายวัน · ตัวหาร · INVALID/ERROR · วันก่อน', async ({ page, browser, baseURL }) => {
  const names=await sendG9Seed(page); await finalRows(page,names);
  const u2=await newUser(browser,baseURL,'staff2'); for(const n of ['c5_b0_t0_s319.jpg','c5_b0_t0_poison.jpg']) await sendFilesUi(u2,[n]); await finalRows(u2,['c5_b0_t0_s319.jpg','c5_b0_t0_poison.jpg']);
  const reviewer=await newUser(browser,baseURL,'reviewer1'); await reviewer.goto('/report'); await expect(reviewer.getByTestId('report-date')).toHaveValue(TODAY);
  const report=async()=>reviewer.locator('[data-testid="report-row"]').evaluateAll(es=>es.map(e=>Object.fromEntries(['unit','ok-rate','alert','total','n-ok','n-warn','n-alert','n-invalid','n-error'].map(k=>[k,e.getAttribute(`data-${k}`)]))));
  let rows=await report(); expect(rows.find(x=>x.unit==='U1')).toMatchObject({unit:'U1','ok-rate':'70.0',alert:'none',total:'14','n-ok':'7','n-warn':'2','n-alert':'1','n-invalid':'3','n-error':'1'}); expect(rows.find(x=>x.unit==='U2')).toMatchObject({unit:'U2','ok-rate':'NA',alert:'none',total:'2','n-ok':'0','n-invalid':'1','n-error':'1'});
  await reviewer.getByTestId('report-date').fill(YESTERDAY); await reviewer.getByTestId('report-date').dispatchEvent('change'); await expect.poll(async()=>{const r=await report(); return !r.length||r.every(x=>x.total==='0');}).toBe(true);
});

test('TC-G9-2 รายงานเปลี่ยนตาม override และปัดครึ่งขึ้น', async ({ page, browser, baseURL, request }) => {
  const seed=await sendG9Seed(page); await finalRows(page,seed); const reviewer=await newUser(browser,baseURL,'reviewer1'); await reviewer.goto('/results');
  const row=reviewer.locator('[data-testid="result-row"][data-item="c16_b0_t0.jpg"]'); await row.getByTestId('override-open').click(); await reviewer.getByTestId('override-status').selectOption('OK'); await reviewer.getByTestId('override-reason').fill('ตรวจภาพแล้วปกติ'); await reviewer.getByTestId('override-submit').click(); await expect(row).toHaveAttribute('data-status','OK'); await reviewer.goto('/report'); await expect.poll(async()=>reviewer.locator('[data-testid="report-row"][data-unit="U1"]').getAttribute('data-ok-rate')).toBe('80.0');
  await reset(request,baseURL); await page.context().clearCookies(); await login(page,'staff1'); await uploadByApiBatches(page,['c5_b0_t0_b01.jpg',...await copyWarnFiles(15)]); await finalRows(page,['c5_b0_t0_b01.jpg',...Array.from({length:15},(_,i)=>`c16_b0_t0_w${String(i+1).padStart(2,'0')}.jpg`)]); await switchUser(page,'reviewer1'); await page.goto('/report'); await expect(page.locator('[data-testid="report-row"][data-unit="U1"]')).toHaveAttribute('data-ok-rate','6.3'); await expect(page.locator('[data-testid="report-row"][data-unit="U1"]')).toHaveAttribute('data-alert','red');
  await reset(request,baseURL); await page.context().clearCookies(); await login(page,'staff1'); await uploadByApiBatches(page,['c5_b0_t0_b01.jpg','c5_b0_t0_b02.jpg','c31_b0_t0.jpg']); await finalRows(page,['c5_b0_t0_b01.jpg','c5_b0_t0_b02.jpg','c31_b0_t0.jpg']); await switchUser(page,'reviewer1'); await page.goto('/report'); await expect(page.locator('[data-testid="report-row"][data-unit="U1"]')).toHaveAttribute('data-ok-rate','66.7'); await expect(page.locator('[data-testid="report-row"][data-unit="U1"]')).toHaveAttribute('data-alert','red');
});

test('TC-G10-1 สีแดงที่ 69.9 · 70.0 · 70.1', async ({ page, request, baseURL }) => {
  const warns=await copyWarnFiles(22); const situations=[{ok:51,warn:22,rate:'69.9',alert:'red'},{ok:7,warn:3,rate:'70.0',alert:'none'},{ok:47,warn:20,rate:'70.1',alert:'none'}];
  for(let ix=0;ix<situations.length;ix++) { if(ix) { await reset(request,baseURL); await page.context().clearCookies(); await login(page,'staff1'); }
    const s=situations[ix]; const okNames=[...seqNames('b',1,Math.min(s.ok,31)),...seqNames('lb',1,s.ok-31)]; await uploadByApiBatches(page,okNames); await uploadByApiBatches(page,warns.slice(0,s.warn)); await finalRows(page,[...okNames,...warns.slice(0,s.warn).map(p=>path.basename(p))]); await page.context().clearCookies(); await login(page,'reviewer1'); await page.goto('/report'); const row=page.locator('[data-testid="report-row"][data-unit="U1"]'); await expect(row).toHaveAttribute('data-ok-rate',s.rate); await expect(row).toHaveAttribute('data-alert',s.alert);
  }
});

test('TC-G11-1 CSV header, data, and report-row values', async ({ page, browser, baseURL }) => {
  const names=await sendG9Seed(page); await finalRows(page,names); const u2=await newUser(browser,baseURL,'staff2'); for(const n of ['c5_b0_t0_s319.jpg','c5_b0_t0_poison.jpg']) await sendFilesUi(u2,[n]); await finalRows(u2,['c5_b0_t0_s319.jpg','c5_b0_t0_poison.jpg']);
  const reviewer=await newUser(browser,baseURL,'reviewer1'); await reviewer.goto('/report'); const expected=await reviewer.locator('[data-testid="report-row"]').evaluateAll(es=>es.map(e=>['unit','total','n-ok','n-warn','n-alert','n-invalid','n-error','ok-rate'].map(k=>e.getAttribute(`data-${k}`))));
  const [download]=await Promise.all([reviewer.waitForEvent('download'),reviewer.getByTestId('report-export-csv').click()]); expect(download.suggestedFilename()).toBe(`roadcount-report-${TODAY}.csv`);
  const response=await reviewer.request.get(`/api/report/csv?date=${TODAY}`); expect(response.status()).toBe(200); const csv=await response.text(); const lines=csv.trim().split(/\r?\n/); expect(lines[0]).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate'); expect(lines.slice(1)).toContain(`${TODAY},U1,14,7,2,1,3,1,70.0`); expect(lines.slice(1)).toContain(`${TODAY},U2,2,0,0,0,1,1,NA`);
  const parsed=lines.slice(1).map(line=>line.split(',')); expect(parsed).toHaveLength(expected.length); for(const row of expected) { const match=parsed.find(cols=>cols[1]===row[0]); expect(match).toBeTruthy(); expect(match!.slice(2)).toEqual([row[1],row[2],row[3],row[4],row[5],row[6],row[7]]); }
});

test('TC-RES-1 results 301 rows · newest first · complete data · reviewer filter', async ({ page }) => {
  const source=fixtureFile('c5_b0_t0_lb01.jpg'); const dir=path.join(ROOT,'test/fixtures/gen'); fs.mkdirSync(dir,{recursive:true}); const names:string[]=[]; const paths:string[]=[];
  for(let batch=1;batch<=10;batch++) for(let i=1;i<=30;i++) { const name=`c5_b0_t0_lb${String(i).padStart(2,'0')}_r${String(batch).padStart(2,'0')}.jpg`; const full=path.join(dir,name); fs.copyFileSync(source,full); names.push(name); paths.push(full); } names.push('c31_b0_t0.jpg'); paths.push(fixtureFile('c31_b0_t0.jpg'));
  for(let i=0;i<paths.length;i+=30) { const response=await sendPathsUi(page,paths.slice(i,i+30)); expect(response.status(),`RES submit batch ${i}`).toBeLessThan(300); await finalRows(page,names.slice(0,Math.min(i+30,names.length))); }
  await finalRows(page,names); await page.context().clearCookies(); await login(page,'reviewer1'); await page.goto('/results');
  const rows=page.locator('[data-testid="result-row"]'); await expect(rows).toHaveCount(301); await expect(rows.first()).toHaveAttribute('data-item','c31_b0_t0.jpg');
  const required=['item','unit','urgent','status','original-status','seq','attempts','upstream','request-id']; const all=await rows.evaluateAll((els,attrs)=>els.map(e=>Object.fromEntries(attrs.map(k=>[k,e.getAttribute(`data-${k}`)]))),required);
  for(const row of all) for(const key of required) expect(row[key],`${key} exists`).not.toBeNull();
  expect(await rows.first().innerText()).toMatch(/\b\d+\s+\d+\s+\d+\b/);
  const selects=page.locator('select'); if(await selects.count()) { await selects.first().selectOption({label:/ALERT/i}).catch(async()=>selects.first().selectOption('ALERT')); await expect(rows).toHaveCount(1); await expect(rows.first()).toHaveAttribute('data-status','ALERT'); await selects.first().selectOption({label:/ทั้งหมด|all/i}).catch(async()=>selects.first().selectOption('')); await expect(rows).toHaveCount(301); }
});
