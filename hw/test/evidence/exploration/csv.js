// กด report-export-csv แล้วคืนเนื้อไฟล์ CSV
async (page) => {
  await page.goto('http://localhost:3430/report');
  await page.waitForSelector('[data-testid=report-row]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=report-export-csv]')]);
  const st = await dl.createReadStream(); let t=''; for await (const c of st) t += c;
  return [dl.suggestedFilename(), t];
}
