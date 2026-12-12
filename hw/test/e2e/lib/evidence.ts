import type { Page } from '@playwright/test';

export async function showEvidence(page: Page, title: string, data: unknown): Promise<void> {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;padding:34px;background:#101827;color:#e5edf7;font:16px/1.5 system-ui,sans-serif}
    main{width:892px;margin:0 auto}h1{font-size:27px;margin:0 0 22px;color:#93c5fd}
    pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#172338;border:1px solid #334155;border-radius:12px;padding:22px;min-height:320px;font:15px/1.6 ui-monospace,monospace}
    footer{margin-top:18px;color:#94a3b8;font-size:13px}
  </style></head><body><main><h1></h1><pre></pre><footer>RoadCount · หลักฐานคำขอและคำตอบ</footer></main></body></html>`);
  await page.locator('h1').evaluate((element, value) => { element.textContent = value; }, title);
  await page.locator('pre').evaluate((element, value) => { element.textContent = JSON.stringify(value, null, 2); }, data);
  await page.waitForTimeout(700);
}
