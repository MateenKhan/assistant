import { expect, test, type Page } from '@playwright/test';

const START = 'Wardrobe 1800 mm wide, 2100 mm high, 2 doors, 2 drawers';
const CHANGED = 'Wardrobe 2400 mm wide, 2100 mm high, 3 doors, 4 drawers';
const LAYOUT_IDS = ['width', 'doors', 'drawers'];
const PHONE_TARGET_PX = 44;

async function noSideways(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
}

async function everyButtonIconOnly(page: Page): Promise<void> {
  const buttons = await page.locator('.assistant-changes button').evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      text: (element.textContent ?? '').trim(),
      icon: element.querySelector('svg') !== null,
      testId: element.getAttribute('data-testid') ?? '',
    })),
  );
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    expect(button.label, button.testId).not.toBe('');
    expect(button.text, button.testId).toBe('');
    expect(button.icon, button.testId).toBe(true);
    expect(button.testId).not.toBe('');
  }
}

test('approve all changes the wardrobe, undo all puts it back, and a failing change says what was rolled back', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  await page.goto('/changes');
  const wardrobe = page.getByTestId('wardrobe-text');
  await expect(wardrobe).toHaveText(START);
  await expect(page.getByTestId('changes-layout')).toHaveAttribute('data-layout', phone ? 'phone' : 'desktop');
  await everyButtonIconOnly(page);
  await noSideways(page);

  if (phone) {
    const rows = await page.locator('.assistant-change').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
    expect(rows.length).toBe(5);
    for (const height of rows) expect(height).toBeGreaterThanOrEqual(PHONE_TARGET_PX);
    const targets = await page.locator('.assistant-changes button').evaluateAll((elements) =>
      elements.map((element) => Math.min(element.getBoundingClientRect().width, element.getBoundingClientRect().height)),
    );
    for (const size of targets) expect(size).toBeGreaterThanOrEqual(PHONE_TARGET_PX);
  }

  await page.getByTestId('changes-layout-approve-all').click();
  if (phone) {
    await expect(page.getByTestId('changes-layout-row-width-status')).toHaveAttribute('data-status', 'previewing');
    await expect(page.getByTestId('changes-layout-row-doors-status')).toHaveAttribute('data-status', 'waiting');
    await expect(wardrobe).toHaveText('Wardrobe 2400 mm wide, 2100 mm high, 2 doors, 2 drawers');
    for (const id of LAYOUT_IDS) {
      await expect(page.getByTestId(`changes-layout-row-${id}-status`)).toHaveAttribute('data-status', 'previewing');
      await page.getByTestId(`changes-layout-keep-${id}`).click();
    }
  }
  await expect(wardrobe).toHaveText(CHANGED);
  for (const id of LAYOUT_IDS) await expect(page.getByTestId(`changes-layout-row-${id}-status`)).toHaveAttribute('data-status', 'applied');
  await expect(page.getByTestId('wardrobe-focus')).not.toHaveText('');
  await everyButtonIconOnly(page);
  await noSideways(page);

  await page.getByTestId('changes-layout-undo-all').click();
  await expect(wardrobe).toHaveText(START);
  for (const id of LAYOUT_IDS) await expect(page.getByTestId(`changes-layout-row-${id}-status`)).toHaveAttribute('data-status', 'undone');

  await page.getByTestId('changes-loft-approve-all').click();
  if (phone) {
    await expect(page.getByTestId('changes-loft-row-height-status')).toHaveAttribute('data-status', 'previewing');
    await page.getByTestId('changes-loft-keep-height').click();
  }
  const failure = page.getByTestId('changes-loft-failure');
  await expect(failure).toContainText('Loft above');
  await expect(failure).toContainText('the loft would hit the ceiling');
  await expect(page.getByTestId('changes-loft-row-loft-status')).toHaveAttribute('data-status', 'failed');
  if (phone) {
    await expect(wardrobe).toHaveText('Wardrobe 1800 mm wide, 2400 mm high, 2 doors, 2 drawers');
  } else {
    await expect(failure).toContainText('The earlier change was rolled back.');
    await expect(page.getByTestId('changes-loft-row-height-status')).toHaveAttribute('data-status', 'waiting');
    await expect(wardrobe).toHaveText(START);
  }
  await noSideways(page);
});
