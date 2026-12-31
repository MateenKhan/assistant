import { expect, test } from '@playwright/test';

test('settings load on demand and find a misspelt setting', async ({ page }) => {
  await page.goto('/settings/');
  await expect(page.getByRole('heading', { name: 'Assistant settings' })).toBeVisible();
  await expect(page.getByText('Device fingerprint', { exact: true })).toBeVisible();
  const search = page.getByTestId('settings-search');
  await search.fill('fignerprint');
  await expect(page.getByText('fingerprint', { exact: true })).toBeVisible();
  await search.fill('monthlyCap');
  await expect(page.getByText('monthlyCap', { exact: true })).toBeVisible();
  await search.fill('feedback');
  await expect(page.getByText('Like or dislike', { exact: true })).toBeVisible();
  await search.clear();
  await page.getByTestId('settings-more').click();
  await expect(page.locator('.home-card').nth(25)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
