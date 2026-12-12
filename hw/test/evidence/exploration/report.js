// อ่าน report-row ทุกแถวของวันที่ในหน้า (วันนี้) + ข้อความ/ค่าที่เกี่ยวข้อง
async (page) => {
  await page.goto('http://localhost:3430/report');
  await page.waitForSelector('[data-testid=report-row]', {timeout: 10000}).catch(()=>{});
  await page.waitForTimeout(1500);
  const date = await page.inputValue('[data-testid=report-date]').catch(()=> 'n/a');
  const rows = await page.$$eval('[data-testid=report-row]', rs => rs.map(r => [...r.attributes].filter(a=>a.name.startsWith('data-')&&a.name!=='data-testid').map(a=>a.name.replace('data-','')+'='+a.value).join(' ')));
  return [date, ...rows];
}
