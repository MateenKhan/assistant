import { expect, test } from '@playwright/test';

const FAKE_KEY = 'demo-fake-key-for-tests-W7k2';
const PHONE_TARGET_PX = 44;

test('add a fake key, see only the masked last four, check it and remove it in place', async ({ page }, info) => {
  const dialogs: string[] = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await page.goto('/settings');
  const row = page.getByTestId('ai-settings-keys-openai');
  await expect(row).toBeVisible();
  await page.getByTestId('ai-settings-keys-openai-add').click();
  await page.getByTestId('ai-settings-keys-openai-field').fill(FAKE_KEY);
  await page.getByTestId('ai-settings-keys-openai-save').click();
  await expect(page.getByTestId('ai-settings-keys-openai-masked')).toHaveText(`••••${FAKE_KEY.slice(-4)}`);
  expect(await page.content()).not.toContain(FAKE_KEY);
  await page.getByTestId('ai-settings-keys-openai-check').click();
  await expect(page.getByTestId('ai-settings-keys-openai-verdict')).toHaveText('Works');

  const buttons = page.getByTestId('settings-scope').locator('button');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const button = buttons.nth(index);
    expect((await button.getAttribute('aria-label')) ?? '').not.toBe('');
    expect(((await button.innerText()) ?? '').trim()).toBe('');
  }

  if (info.project.name === 'phone') {
    const targets = page.getByTestId('settings-scope').locator('.assistant-settings-row, button, input');
    const total = await targets.count();
    for (let index = 0; index < total; index += 1) {
      const box = await targets.nth(index).boundingBox();
      if (!box) continue;
      expect(box.height, `target ${index} is too short`).toBeGreaterThanOrEqual(PHONE_TARGET_PX);
    }
  }

  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide).toBeLessThanOrEqual(0);

  await page.getByTestId('ai-settings-keys-openai-remove').click();
  await expect(page.getByTestId('ai-settings-keys-openai-ask')).toHaveText('Remove the OpenAI key?');
  await page.getByTestId('ai-settings-keys-openai-confirm').click();
  await expect(page.getByTestId('ai-settings-keys-openai-empty')).toBeVisible();
  await expect(page.getByTestId('ai-settings-keys-openai-masked')).toHaveCount(0);
  expect(dialogs).toEqual([]);
});
