import { expect, test } from '@playwright/test';

test('the demo page shows the assistant placeholder', async ({ page }) => {
  await page.goto('/primitives');
  await expect(page.getByTestId('assistant-placeholder')).toHaveText('@jugaaadi/assistant');
  await expect(page.getByTestId('assistant-chat-access')).toHaveText('signed-in');
});
