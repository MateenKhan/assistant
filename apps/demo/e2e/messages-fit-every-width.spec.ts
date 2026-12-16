import { expect, test, type Page } from '@playwright/test';

async function sidewaysOverflow(page: Page): Promise<{ list: number; document: number; outside: string[] }> {
  return page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('[data-testid="message-list"]');
    if (!list) throw new Error('The message list is missing.');
    const edge = list.getBoundingClientRect();
    const scrollsInside = (element: Element): boolean => {
      for (let at = element.parentElement; at && at !== list; at = at.parentElement) {
        if (['auto', 'scroll'].includes(getComputedStyle(at).overflowX)) return true;
      }
      return false;
    };
    const outside: string[] = [];
    for (const element of list.querySelectorAll('*')) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || scrollsInside(element)) continue;
      if (box.right > edge.right + 1 || box.left < edge.left - 1) {
        outside.push(`${element.tagName.toLowerCase()}.${element.className} ${Math.round(box.right - edge.right)}px`);
      }
    }
    const root = document.documentElement;
    return { list: list.scrollWidth - list.clientWidth, document: root.scrollWidth - root.clientWidth, outside };
  });
}

test('the message list never scrolls sideways with a wide table and a long code line', async ({ page }) => {
  await page.goto('/messages');
  const list = page.getByTestId('message-list');
  await expect(list).toBeVisible();
  await expect(list.getByTestId('markdown-table')).toHaveCount(1);
  const codeBlocks = list.getByTestId('code-block');
  await expect(codeBlocks.first()).toBeVisible();
  const fits = { list: 0, document: 0, outside: [] };
  expect(await sidewaysOverflow(page)).toEqual(fits);
  for (const wrap of await list.getByTestId('code-wrap').all()) await wrap.click();
  await expect(codeBlocks.first()).toHaveAttribute('data-wrap', 'off');
  expect(await sidewaysOverflow(page)).toEqual(fits);
  await list.getByTestId('code-fold').first().click();
  await page.getByTestId('messages-theme-dark').click();
  expect(await sidewaysOverflow(page)).toEqual(fits);
});

test('every button in the message list has an aria-label and no text label', async ({ page }) => {
  await page.goto('/messages');
  const buttons = page.getByTestId('message-list-frame').locator('button');
  await expect(buttons.first()).toBeVisible();
  const geometry = await page.getByTestId('message-list').evaluate((element) => ({
    scrollable: element.scrollHeight - element.clientHeight,
    fromBottom: element.scrollHeight - element.clientHeight - element.scrollTop,
  }));
  expect(geometry.scrollable, 'the sample list must be taller than its frame').toBeGreaterThan(100);
  expect(geometry.fromBottom, 'the list starts at the newest message').toBeLessThanOrEqual(24);
  await page.getByTestId('message-list').evaluate((element) => {
    element.scrollTop = 0;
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
