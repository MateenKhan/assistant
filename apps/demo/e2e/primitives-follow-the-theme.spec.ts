import { expect, test } from '@playwright/test';

const LIGHT_PANEL = 'rgb(246, 247, 249)';
const DARK_PANEL = 'rgb(23, 26, 33)';

test('every button in the primitives section has an aria-label, a testid and no text label', async ({ page }) => {
  await page.goto('/primitives');
  const buttons = page.getByTestId('primitives').locator('button');
  await expect(buttons.first()).toBeVisible();
  const found = await buttons.evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      testId: element.getAttribute('data-testid') ?? '',
      text: (element as HTMLElement).innerText.trim(),
    })),
  );
  expect(found.length).toBeGreaterThanOrEqual(8);
  for (const button of found) {
    expect(button.label, `button ${button.testId}`).not.toBe('');
    expect(button.testId, `button labelled ${button.label}`).not.toBe('');
    expect(button.text, `button ${button.testId}`).toBe('');
  }
});

test('switching dark and light changes the panel background', async ({ page }) => {
  await page.goto('/primitives');
  const panel = page.getByTestId('primitives-panel');
  const toggle = page.getByTestId('theme-dark');
  const background = (): Promise<string> => panel.evaluate((element) => getComputedStyle(element).backgroundColor);
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(await background()).toBe(LIGHT_PANEL);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(await background()).toBe(DARK_PANEL);
  await toggle.click();
  expect(await background()).toBe(LIGHT_PANEL);
  const pageRoot = await page.evaluate(() => document.documentElement.style.getPropertyValue('--assistant-panel'));
  expect(pageRoot).toBe('');
});
