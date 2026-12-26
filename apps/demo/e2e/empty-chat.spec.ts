import { expect, test, type Page } from '@playwright/test';

async function openAt(page: Page, hour: string, address = '/chat-panel'): Promise<void> {
  await page.clock.install({ time: new Date(`2026-12-26T${hour}:00`) });
  await page.goto(address);
}

const boxOf = async (page: Page, id: string): Promise<{ x: number; y: number; width: number; height: number }> => {
  const box = await page.getByTestId(id).boundingBox();
  if (!box) throw new Error(`${id} is not on the screen`);
  return box;
};

test('a new chat shows only a greeting for the time of day and the question box', async ({ page }) => {
  await openAt(page, '08:30');
  await expect(page.getByTestId('assistant-panel-empty-name')).toHaveText('Jugaaadi Assistant');
  await expect(page.getByTestId('assistant-panel-empty-greeting')).toHaveText('Good morning');
  await expect(page.getByTestId('assistant-panel-empty-line')).toBeVisible();
  await expect(page.getByTestId('assistant-panel-composer-input')).toBeVisible();
  await expect(page.getByTestId('assistant-panel-empty-examples')).toHaveCount(0);
  await expect(page.getByTestId('assistant-panel-empty').getByRole('button')).toHaveCount(0);
});

test('the greeting changes when the evening comes, with the chat still open', async ({ page }) => {
  await openAt(page, '16:58');
  const greeting = page.getByTestId('assistant-panel-empty-greeting');
  await expect(greeting).toHaveText('Good afternoon');
  await page.clock.runFor('03:00');
  await expect(greeting).toHaveText('Good evening');
});

test('the question box stands in the middle until the first question, then goes to the foot', async ({ page }, { project }) => {
  await openAt(page, '19:00');
  const [chat, before] = [await boxOf(page, 'assistant-panel'), await boxOf(page, 'assistant-panel-foot')];
  const foot = chat.y + chat.height;
  if (project.name === 'desktop') expect(foot - (before.y + before.height)).toBeGreaterThan(chat.height / 5);
  else expect(foot - (before.y + before.height)).toBeLessThan(2);
  const greeting = await boxOf(page, 'assistant-panel-empty-greeting');
  expect(greeting.y).toBeGreaterThan(chat.y + 40);
  expect(greeting.y + greeting.height).toBeLessThan(before.y);
  await page.getByTestId('assistant-panel-composer-input').fill('How wide should a walkway be?');
  await page.getByTestId('assistant-panel-composer-send').click();
  await expect(page.getByTestId('assistant-panel-empty')).toHaveCount(0);
  const after = await boxOf(page, 'assistant-panel-foot');
  expect(foot - (after.y + after.height)).toBeLessThan(2);
});

test('example questions given by the app stay above the question box on a low screen', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await openAt(page, '19:00', '/chat-window?state=empty');
  const list = await boxOf(page, 'chat-window-empty');
  const foot = await boxOf(page, 'chat-window-foot');
  expect(list.y + list.height).toBeLessThanOrEqual(foot.y + 1);
  await page.getByTestId('chat-window-empty-example-3').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('chat-window-empty-example-3')).toBeInViewport();
  await page.getByTestId('chat-window-empty-greeting').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('chat-window-empty-greeting')).toBeInViewport({ ratio: 1 });
});

test('in a low and narrow window nothing above the examples is out of reach', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await openAt(page, '19:00', '/chat-window?state=empty');
  const list = page.getByTestId('chat-window-empty');
  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await list.evaluate((element) => element.scrollTo(0, 0));
  const first = await list.evaluate((element) => element.firstElementChild!.getBoundingClientRect().top - element.getBoundingClientRect().top);
  expect(first).toBeGreaterThanOrEqual(0);
});
