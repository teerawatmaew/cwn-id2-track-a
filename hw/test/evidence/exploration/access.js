// เปิดทุกหน้าด้วยบัญชีของเซสชัน แล้วรายงาน HTTP status + URL สุดท้าย + จำนวน result-row
async (page) => {
  const out = [];
  for (const p of ['/submit','/results','/report','/telemetry']) {
    const r = await page.goto('http://localhost:3430' + p);
    await page.waitForTimeout(1500);
    const rows = await page.locator('[data-testid=result-row]').count();
    const units = await page.$$eval('[data-testid=result-row]', rs => [...new Set(rs.map(r => r.getAttribute('data-unit')))]);
    out.push(p + ' -> ' + r.status() + ' ' + new URL(page.url()).pathname + ' rows=' + rows + ' units=' + units);
  }
  return out;
}
