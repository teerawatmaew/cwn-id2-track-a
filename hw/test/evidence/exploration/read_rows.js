// อ่านแถวใน /results (รอให้ครบ N แถวหรือหมดเวลา) แล้วคืนแอตทริบิวต์หลักต่อแถว
async (page) => {
  await page.goto('http://localhost:3430/results');
  await page.waitForSelector('[data-testid=result-row]', {timeout: 15000}).catch(()=>{});
  await page.waitForTimeout(3000);
  return await page.$$eval('[data-testid=result-row]', rs => rs.map(r => ['item','status','original-status','seq','attempts','urgent','unit','upstream'].map(k => r.getAttribute('data-'+k)).join('|')));
}
