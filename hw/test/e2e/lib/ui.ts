import type { Page } from '@playwright/test';

export async function login(page: Page, username: string, password = 'Hw-test-pass'): Promise<void> {
  await page.goto('/login');
  await page.getByTestId('login-username').fill(username);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  await page.waitForURL((url) => url.pathname !== '/login', { timeout: 15_000 });
}

export async function sendBatchViaUi(
  page: Page,
  fixturePaths: string[],
  urgent = false,
): Promise<void> {
  await page.goto('/submit');
  if (fixturePaths.length) await page.getByTestId('submit-files').setInputFiles(fixturePaths);
  if (urgent) await page.getByTestId('submit-urgent').check();
  await page.getByTestId('submit-send').click();
}

const finalStatuses = new Set(['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR']);

export async function waitForFinalResult(page: Page, item: string, timeoutMs = 30_000) {
  await page.goto('/results');
  const escapedItem = item.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  const exactRow = page.locator(`[data-testid="result-row"][data-item="${escapedItem}"]`).first();
  await exactRow.waitFor({ state: 'attached', timeout: timeoutMs });
  await page.waitForFunction(
    ({ selector, statuses }) => {
      const row = document.querySelector(selector);
      return Boolean(row && statuses.includes(row.getAttribute('data-status') || ''));
    },
    { selector: `[data-testid="result-row"][data-item=${JSON.stringify(item)}]`, statuses: [...finalStatuses] },
    { timeout: timeoutMs },
  );
  return exactRow;
}

const rowAttributes = [
  'item', 'unit', 'urgent', 'status', 'original-status', 'seq', 'attempts', 'upstream', 'request-id',
];

export async function readRowData(row: import('@playwright/test').Locator): Promise<Record<string, string | null>> {
  return row.evaluate((element, attributes) => Object.fromEntries(
    attributes.map((name) => [name, element.getAttribute(`data-${name}`)]),
  ), rowAttributes);
}
