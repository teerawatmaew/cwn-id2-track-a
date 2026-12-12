// แก้ผลแถวที่ data-item ตรงกับ ITEMIDX (ลำดับของแถว WARN) ด้วยเหตุผลใน REASONS ตามลำดับ · คืนข้อความ error และสถานะหลังแก้
async (page) => {
  const out = [];
  await page.goto('http://localhost:3430/results');
  await page.waitForSelector('[data-testid=result-row]');
  const reasons = REASONS;
  for (const [idx, reason] of reasons) {
    const row = page.locator('[data-testid=result-row][data-status=WARN]').nth(idx);
    await page.waitForTimeout(500);
    await row.locator('[data-testid=override-open]').click();
    await page.selectOption('[data-testid=override-status]', 'OK');
    await page.fill('[data-testid=override-reason]', reason);
    await page.click('[data-testid=override-submit]');
    await page.waitForTimeout(1200);
    const err = await page.locator('[data-testid=override-error]').allTextContents();
    const after = await page.$$eval('[data-testid=result-row]', rs => rs.map(r => r.getAttribute('data-item') + ':' + r.getAttribute('data-status') + '/' + r.getAttribute('data-original-status')));
    out.push(JSON.stringify(reason) + ' err=' + JSON.stringify(err) + ' rows=' + after.join(','));
    if (err.length) await page.keyboard.press('Escape');
  }
  return out;
}
