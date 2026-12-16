import { expect, test, type Page } from '@playwright/test';

async function ask(page: Page, question: string): Promise<void> {
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill(question);
  await field.press('Enter');
}

async function sticksOut(page: Page): Promise<string[]> {
  return page.getByTestId('assistant-panel').evaluate((panel) => {
    const edge = panel.getBoundingClientRect().right + 0.5;
    return Array.from(panel.querySelectorAll<HTMLElement>('*'))
      .filter((element) => element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().right > edge)
      .map((element) => element.getAttribute('data-testid') ?? element.className.toString());
  });
}

test('an answer lists its sources under the text, each with a link as a link and one without as plain text', async ({ page }) => {
  await page.goto('/panel-sources');
  await ask(page, 'where is the shelf button');
  const answer = page.getByTestId('assistant-message').last();
  await expect(answer).toContainText('Press the shelf button');
  const sources = answer.getByTestId('message-sources');
  await expect(sources).toBeVisible();
  const link = sources.getByTestId('message-source-add-shelf-link');
  await expect(link).toHaveText('Adding a shelf');
  await expect(link).toHaveAttribute('href', 'https://example.com/help/add-shelf');
  expect(await link.evaluate((element) => element.tagName)).toBe('A');
  const plain = sources.getByTestId('message-source-toolbar-link');
  await expect(plain).toHaveText('The toolbar along the top');
  expect(await plain.evaluate((element) => element.tagName)).not.toBe('A');
  const textBottom = await answer.locator('.assistant-md').evaluate((element) => element.getBoundingClientRect().bottom);
  const sourcesTop = await sources.evaluate((element) => element.getBoundingClientRect().top);
  expect(sourcesTop).toBeGreaterThanOrEqual(textBottom - 0.5);
});

test('an off-topic notice offers three suggestions, and pressing one asks it without sending the notice back', async ({ page }) => {
  await page.goto('/panel-sources');
  await ask(page, 'what is the weather');
  const notice = page.getByTestId('notice-message').last();
  await expect(notice).toHaveAttribute('data-reason', 'off_topic');
  await expect(notice.getByTestId('notice-text')).toHaveText('I can only help with designing in this app.');
  const rows = notice.getByTestId('notice-suggestions').locator('li');
  await expect(rows).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) {
    const row = notice.getByTestId(`notice-suggestion-${index}`);
    const button = row.getByTestId(`notice-suggestion-${index}-ask`);
    const words = (await row.locator('.assistant-suggestion-text').innerText()).trim();
    await expect(button).toHaveAttribute('aria-label', `Ask: ${words}`);
    expect((await button.innerText()).trim()).toBe('');
  }
  await notice.getByTestId('notice-suggestion-0-ask').click();
  await expect(page.getByTestId('user-message').last()).toContainText('where is the shelf button');
  await expect(page.getByTestId('assistant-message').last().getByTestId('message-sources')).toBeVisible();
  await expect(page.getByTestId('demo-sources-wire')).toHaveText('user:where is the shelf button');
});

test('a not-found notice shows the sources that came with it', async ({ page }) => {
  await page.goto('/panel-sources');
  await ask(page, 'zzqq');
  const notice = page.getByTestId('notice-message').last();
  await expect(notice).toHaveAttribute('data-reason', 'not_found');
  await expect(notice.getByTestId('notice-suggestions')).toHaveCount(0);
  const sources = notice.getByTestId('message-sources');
  await expect(sources.locator('li')).toHaveCount(2);
  await expect(sources.getByTestId('message-source-getting-started-link')).toHaveAttribute('href', 'https://example.com/help/getting-started');
});

test('sources, notices and suggestions stay inside the panel width', async ({ page }) => {
  await page.goto('/panel-sources');
  await ask(page, 'where is the shelf button');
  await expect(page.getByTestId('message-sources').last()).toBeVisible();
  await ask(page, 'what is the weather');
  await expect(page.getByTestId('notice-suggestion-2')).toBeVisible();
  await ask(page, 'zzqq');
  await expect(page.getByTestId('notice-message').last().getByTestId('message-sources')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(await sticksOut(page)).toEqual([]);
});
