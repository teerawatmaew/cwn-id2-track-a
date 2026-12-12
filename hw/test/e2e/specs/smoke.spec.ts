import { expect, test } from '@playwright/test';
import { login } from '../lib/ui';

test('health endpoint responds and staff1 can log in', async ({ page, request, baseURL }) => {
  const health = await request.get(new URL('/api/health', baseURL).toString());
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok' });

  await login(page, 'staff1');
  await expect(page).toHaveURL(/\/submit$/);
  await expect(page.getByTestId('submit-send')).toBeVisible();
});
