import { expect, test, type Page } from '@playwright/test';

async function sidewaysOverflow(page: Page): Promise<{ list: number; document: number }> {
  return page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('[data-testid="message-list"]');
    if (!list) throw new Error('The message list is missing.');
    const root = document.documentElement;
    return { list: list.scrollWidth - list.clientWidth, document: root.scrollWidth - root.clientWidth };
  });
}

test('the message list never scrolls sideways with a wide table and a long code line', async ({ page }) => {
  await page.goto('/messages');
  const list = page.getByTestId('message-list');
  await expect(list).toBeVisible();
  await expect(list.getByTestId('markdown-table')).toHaveCount(1);
  const codeBlocks = list.getByTestId('code-block');
  await expect(codeBlocks.first()).toBeVisible();
  expect(await sidewaysOverflow(page)).toEqual({ list: 0, document: 0 });
  for (const wrap of await list.getByTestId('code-wrap').all()) await wrap.click();
  await expect(codeBlocks.first()).toHaveAttribute('data-wrap', 'off');
  expect(await sidewaysOverflow(page)).toEqual({ list: 0, document: 0 });
  await list.getByTestId('code-fold').first().click();
  await page.getByTestId('messages-theme-dark').click();
  expect(await sidewaysOverflow(page)).toEqual({ list: 0, document: 0 });
});

test('every button in the message list has an aria-label and no text label', async ({ page }) => {
  await page.goto('/messages');
  const buttons = page.getByTestId('message-list-frame').locator('button');
  await expect(buttons.first()).toBeVisible();
  await page.getByTestId('message-list').evaluate((element) => {
    element.scrollTop = 0;
    element.dispatchEvent(new Event('scroll'));
  });
  await expect(page.getByTestId('message-list-newest')).toBeVisible();
  const found = await buttons.evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      testId: element.getAttribute('data-testid') ?? '',
      text: (element as HTMLElement).innerText.trim(),
    })),
  );
  expect(found.length).toBeGreaterThanOrEqual(10);
  for (const button of found) {
    expect(button.label, `button ${button.testId}`).not.toBe('');
    expect(button.testId, `button labelled ${button.label}`).not.toBe('');
    expect(button.text, `button ${button.testId}`).toBe('');
  }
});
