// ส่งหลายชุด: รายการ cases = [[ชื่อ, [ไฟล์...], ด่วนหรือไม่]] · คืน error + จำนวนแถวที่เพิ่ม (GET /api/items)
async (page) => {
  const F = '/workspace/plans/roadcount-test/work/test/fixtures/files/';
  const out = [];
  const count = async () => { const r = await page.request.get('http://localhost:3430/api/items'); const j = await r.json(); return (Array.isArray(j) ? j : j.items || []).length; };
  for (const [label, files, urgent] of __CASES__) {
    const before = await count();
    await page.goto('http://localhost:3430/submit');
    if (files.length) await page.setInputFiles('[data-testid=submit-files]', files.map(f => F + f));
    if (urgent) await page.check('[data-testid=submit-urgent]');
    await page.click('[data-testid=submit-send]');
    await page.waitForTimeout(1200);
    const err = await page.locator('[data-testid=submit-error]').allTextContents();
    out.push(label + ' | err=' + JSON.stringify(err) + ' | rows +' + ((await count()) - before));
  }
  return out;
}
