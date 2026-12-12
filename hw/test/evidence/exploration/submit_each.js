// ส่งไฟล์ทีละไฟล์ (1 ชุดต่อ 1 ไฟล์) แล้วคืน submit-error ของแต่ละไฟล์ · แก้ FILES ก่อนรัน
async (page) => {
  const F = '/workspace/plans/roadcount-test/work/test/fixtures/files/';
  const names = FILES;
  const out = [];
  for (const n of names) {
    await page.goto('http://localhost:3430/submit');
    await page.setInputFiles('[data-testid=submit-files]', F + n);
    await page.click('[data-testid=submit-send]');
    await page.waitForTimeout(500);
    const err = await page.locator('[data-testid=submit-error]').allTextContents();
    out.push(n + ' -> ' + JSON.stringify(err));
  }
  return out;
}
