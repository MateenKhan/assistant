import { expect, test } from '@playwright/test';

test('a typed message streams the canned answer in, and stop ends it mid-answer', async ({ page }) => {
  await page.goto('/panel');
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('How many doors for a two metre wardrobe?');
  await field.press('Enter');
  const answer = page.getByTestId('demo-chat-assistant');
  await expect(answer).toContainText('wardrobe');
  await expect(page.getByTestId('assistant-panel-composer-stop')).toBeVisible();
  await page.getByTestId('assistant-panel-composer-stop').click();
  await expect(page.getByTestId('assistant-panel-composer-send')).toBeVisible();
  const stopped = (await answer.innerText()).trim();
  await page.waitForTimeout(400);
  expect((await answer.innerText()).trim()).toBe(stopped);
  expect(stopped.endsWith('bed.')).toBe(false);
});

test('the daily limit state shows the reset time in local time', async ({ page }) => {
  await page.goto('/panel');
  await page.getByTestId('trigger-daily_limit').click();
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('hello');
  await field.press('Enter');
  const body = page.getByTestId('assistant-panel-notice-body');
  await expect(page.getByTestId('assistant-panel-notice-title')).toHaveText('Daily limit reached');
  const expected = await page.evaluate(() =>
    new Date(Date.now() + 3 * 3_600_000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
  );
  await expect(body).toContainText(expected);
});

test('no horizontal scroll, every button labelled and icon-only, and the host root keeps its own variables', async ({ page }) => {
  await page.goto('/panel');
  await page.getByTestId('trigger-provider_down').click();
  await page.getByTestId('assistant-panel-composer-input').fill('hi');
  await page.getByTestId('assistant-panel-composer-input').press('Enter');
  await expect(page.getByTestId('assistant-panel-notice')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const buttons = await page.locator('button').evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      id: element.getAttribute('data-testid') ?? '',
      text: (element as HTMLElement).innerText.trim(),
    })),
  );
  expect(buttons.length).toBeGreaterThanOrEqual(8);
  for (const button of buttons) {
    expect(button.label, button.id).not.toBe('');
    expect(button.text, button.id).toBe('');
  }
  const rootValue = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--assistant-panel').trim());
  expect(rootValue).toBe('');
  const hostValue = await page.evaluate(() => {
    document.documentElement.style.setProperty('--assistant-accent', 'rgb(1, 2, 3)');
    return getComputedStyle(document.documentElement).getPropertyValue('--assistant-accent').trim();
  });
  expect(hostValue).toBe('rgb(1, 2, 3)');
});
