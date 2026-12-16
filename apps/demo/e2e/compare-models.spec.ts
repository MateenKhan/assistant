import { expect, test, type Page } from '@playwright/test';

const ANSWERING = ['swift-model', 'steady-model', 'deep-model'];

async function ask(page: Page, text: string): Promise<void> {
  await page.getByTestId('compare-input').fill(text);
  await page.getByTestId('compare-send').click();
}

test('several models answer at once and the reader picks the leader', async ({ page }) => {
  await page.goto('/compare');
  await ask(page, 'How many doors for a 2 m wardrobe?');
  for (const model of ANSWERING) await expect(page.getByTestId(`compare-card-${model}-text`)).not.toBeEmpty();
  await expect(page.getByTestId('compare-card-capped-model-status')).toContainText('daily limit');
  await expect(page.getByTestId('compare-card-deep-model-crown')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-model', 'deep-model');
  await expect(page.getByTestId('compare-combined-text')).not.toBeEmpty();
  await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-status', 'done');

  await page.getByTestId('compare-card-swift-model-crown').click();
  await expect(page.getByTestId('compare-card-swift-model-crown')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('compare-card-deep-model-crown')).toHaveAttribute('aria-pressed', 'false');

  await page.getByTestId('compare-combined-use').click();
  await expect(page.getByTestId('compare-used')).not.toBeEmpty();

  await ask(page, 'And the hinges?');
  await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-model', 'swift-model');
  await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-status', 'done');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  const buttons = page.getByTestId('compare-view').locator('button');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(8);
  for (let index = 0; index < count; index++) {
    const button = buttons.nth(index);
    expect((await button.getAttribute('aria-label'))?.trim()).toBeTruthy();
    expect((await button.innerText()).trim()).toBe('');
  }
});

test('the leader card comes first: one row on a desktop, stacked on a phone', async ({ page, isMobile }) => {
  await page.goto('/compare');
  await ask(page, 'How many doors for a 2 m wardrobe?');
  await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-status', 'done');
  await page.getByTestId('compare-card-steady-model-crown').click();
  const boxes = await Promise.all(
    ['steady-model', 'swift-model', 'deep-model', 'capped-model'].map(async (model) => page.getByTestId(`compare-card-${model}`).boundingBox()),
  );
  const [first, ...rest] = boxes.map((box) => box ?? { x: -1, y: -1, width: 0, height: 0 });
  expect(rest).toHaveLength(3);
  for (const box of rest) {
    if (isMobile) {
      expect(Math.round(box.x)).toBe(Math.round(first?.x ?? 0));
      expect(box.y).toBeGreaterThan(first?.y ?? 0);
    } else {
      expect(Math.round(box.y)).toBe(Math.round(first?.y ?? 0));
      expect(box.x).toBeGreaterThan(first?.x ?? 0);
    }
  }
  const buttons = await page.getByTestId('compare-view').locator('button').all();
  expect(buttons.length).toBeGreaterThan(8);
  for (const button of buttons) {
    expect((await button.getAttribute('aria-label'))?.trim()).toBeTruthy();
    expect((await button.innerText()).trim()).toBe('');
    if (!isMobile) continue;
    const box = await button.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
});
