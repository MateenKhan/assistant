import { expect, test } from '@playwright/test';

test('developers can find a text-only chat sync example and private file limits', async ({ page, request }) => {
  const path = '/guides/save-react-chat-history/';
  await page.goto('/');
  await page.getByRole('link', { name: /Save chat history/ }).click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Save chat history in React');
  await expect(page.locator('pre').last()).toContainText("files: 'none'");
  await expect(page.locator('pre').last()).toContainText('if (!response.ok) throw');
  await expect(page.getByTestId('guide-example')).toHaveAttribute('href', 'https://github.com/MateenKhan/assistant/blob/main/docs/storage.md');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const url of ['/guides/', '/llms.txt', '/sitemap.xml']) {
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain(path);
  }
});
