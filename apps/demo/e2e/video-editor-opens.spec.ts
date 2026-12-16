import { expect, test } from '@playwright/test';
import { HOST_BODY, openEditor, watchTrouble, EDITOR_ROOT } from './video-editor-page';

test('the video editor opens from the built package without errors, without sideways scroll, and leaves the host page body alone', async ({ page }) => {
  const trouble = watchTrouble(page);
  const root = await openEditor(page);
  await expect(root.locator('button').first(), 'the editor draws its controls').toBeVisible();
  const body = await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { fontFamily: style.fontFamily, margin: style.margin };
  });
  expect(body.fontFamily, 'the host page keeps its own body font').toBe(HOST_BODY.fontFamily);
  expect(body.margin, 'the host page keeps its own body margin').toBe(HOST_BODY.margin);
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll, `the page does not scroll sideways (${widths.scroll} px of content in ${widths.client} px)`).toBeLessThanOrEqual(widths.client);
  expect(trouble.pageErrors, 'no page errors').toEqual([]);
  expect(trouble.consoleErrors, 'no console errors').toEqual([]);
});

test('every button in the editor has an aria-label', async ({ page }) => {
  await openEditor(page);
  const buttons = page.locator(EDITOR_ROOT).locator('button');
  const total = await buttons.count();
  expect(total, 'SETUP: the editor has buttons to check').toBeGreaterThan(0);
  const unlabelled = await buttons.evaluateAll((all) =>
    all.filter((button) => (button.getAttribute('aria-label') ?? '').trim() === '').map((button) => button.getAttribute('data-testid') ?? button.outerHTML.slice(0, 80)),
  );
  test.info().annotations.push({ type: 'unlabelled editor buttons', description: `${unlabelled.length} of ${total}: ${unlabelled.join(', ') || 'none'}` });
  expect(unlabelled, `editor buttons without an aria-label (${unlabelled.length} of ${total})`).toEqual([]);
});
