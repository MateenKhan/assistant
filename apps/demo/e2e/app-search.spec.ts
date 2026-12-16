import { expect, test, type Page } from '@playwright/test';

const PHONE_TOUCH_PX = 44;

async function ask(page: Page, text: string): Promise<void> {
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill(text);
  await field.press('Enter');
}

test('when the AI refuses for the day, a misspelt question still gets the Drawer link from the app first', async ({ page }) => {
  await page.goto('/search');
  await ask(page, 'drwer');
  await expect(page.getByTestId('assistant-panel-notice-title')).toHaveText('Daily limit reached');
  const rows = page.getByTestId('assistant-panel-search-row');
  await expect(rows.first()).toBeVisible();
  await expect(rows.first()).toHaveAttribute('href', '#/add-drawer');
  await expect(rows.first()).toContainText('Left menu');
  await expect(page.getByTestId('assistant-panel-search-spelling')).toContainText('drawer');
  expect(await page.getByTestId('demo-transport-calls').textContent()).toBe('1');
  await rows.first().click();
  await expect(page.getByTestId('demo-opened')).toHaveText('add-drawer');
});

test('with the search toggle on, sending searches the app and never calls the AI', async ({ page }) => {
  await page.goto('/search');
  await page.getByTestId('assistant-panel-search-toggle').click();
  await expect(page.getByTestId('assistant-panel-search-toggle')).toHaveAttribute('aria-pressed', 'true');
  await ask(page, 'hinge');
  await expect(page.getByTestId('assistant-panel-search-row').first()).toBeVisible();
  await ask(page, 'qqqq');
  await expect(page.getByTestId('assistant-panel-search-nothing')).toContainText('qqqq');
  await expect(page.getByTestId('demo-transport-calls')).toHaveText('0');
});

test('result rows are big enough to tap, nothing scrolls sideways, and every button is labelled and icon-only', async ({ page, isMobile }) => {
  await page.goto('/search');
  await ask(page, 'drawer');
  const rows = page.getByTestId('assistant-panel-search-row');
  await expect(rows.first()).toBeVisible();
  const heights = await rows.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(1);
  if (isMobile) for (const height of heights) expect(height).toBeGreaterThanOrEqual(PHONE_TOUCH_PX);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const buttons = await page.locator('button').evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      id: element.getAttribute('data-testid') ?? '',
      text: (element as HTMLElement).innerText.trim(),
    })),
  );
  expect(buttons.map((button) => button.id)).toContain('assistant-panel-search-toggle');
  for (const button of buttons) {
    expect(button.label, button.id).not.toBe('');
    expect(button.text, button.id).toBe('');
  }
});
