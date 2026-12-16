import { expect, test, type Page } from '@playwright/test';

const START = 'Wardrobe 1800 mm wide';
const WIDER = 'Wardrobe 2400 mm wide';
const PHONE_TARGET_PX = 44;

async function noSideways(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
}

async function everyButtonLabelledIconOnly(page: Page, phone: boolean): Promise<void> {
  const buttons = await page.locator('[data-testid="assistant-panel"] button:visible').evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return {
        label: element.getAttribute('aria-label') ?? '',
        text: (element.textContent ?? '').trim(),
        icon: element.querySelector('svg') !== null,
        testId: element.getAttribute('data-testid') ?? '',
        size: Math.min(box.width, box.height),
      };
    }),
  );
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    expect(button.testId).not.toBe('');
    expect(button.label, button.testId).not.toBe('');
    expect(button.text, button.testId).toBe('');
    expect(button.icon, button.testId).toBe(true);
    if (phone) expect(button.size, button.testId).toBeGreaterThanOrEqual(PHONE_TARGET_PX);
  }
}

function rowButton(page: Page, action: string): ReturnType<Page['locator']> {
  return page.locator(`[data-testid^="changes-"][data-testid$="-${action}-width"]`);
}

test('asking to make it wider shows the change cards in the conversation; approve widens the wardrobe and undo puts it back', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  await page.goto('/panel-actions');
  const wardrobe = page.getByTestId('demo-wardrobe');
  await expect(wardrobe).toHaveText(START);
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('make it wider');
  await field.press('Enter');
  const cards = page.getByTestId('demo-chat-changes');
  await expect(cards).toBeVisible();
  await expect(cards.locator('.assistant-changes')).toBeVisible();
  await expect(wardrobe).toHaveText(START);
  await everyButtonLabelledIconOnly(page, phone);
  await noSideways(page);

  await rowButton(page, 'approve').click();
  if (phone) await rowButton(page, 'keep').click();
  await expect(wardrobe).toHaveText(WIDER);
  await everyButtonLabelledIconOnly(page, phone);
  await noSideways(page);

  await rowButton(page, 'undo').click();
  await expect(wardrobe).toHaveText(START);
  await noSideways(page);
});

test('the settings button opens AI settings inside the panel and Escape closes it with focus back on the button', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  await page.goto('/panel-actions');
  const button = page.getByTestId('assistant-panel-settings');
  await expect(button).toBeVisible();
  await everyButtonLabelledIconOnly(page, phone);
  await button.click();
  const sheet = page.getByTestId('assistant-panel-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId('demo-ai-settings')).toBeVisible();
  const inside = await sheet.evaluate((element) => {
    const panel = element.closest('[data-testid="assistant-panel"]')!.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return box.left >= panel.left - 1 && box.right <= panel.right + 1 && box.top >= panel.top - 1;
  });
  expect(inside).toBe(true);
  await noSideways(page);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(button).toBeFocused();

  await button.click();
  await expect(sheet).toBeVisible();
  await sheet.getByTestId('assistant-panel-sheet-close').click();
  await expect(sheet).toHaveCount(0);
  await expect(button).toBeFocused();
});
