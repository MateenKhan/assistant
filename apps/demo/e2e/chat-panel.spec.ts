import { expect, test } from '@playwright/test';

const PHONE_PANEL_WIDTH = 360;

test('a typed message streams the canned answer in, and stop aborts the transport mid-answer', async ({ page }) => {
  await page.goto('/panel');
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('How many doors for a two metre wardrobe?');
  await field.press('Enter');
  const answer = page.getByTestId('demo-chat-assistant');
  await expect(answer).toContainText('wardrobe');
  await expect(page.getByTestId('demo-transport-aborts')).toHaveText('0');
  await page.getByTestId('assistant-panel-composer-stop').click();
  await expect(page.getByTestId('demo-transport-aborts')).toHaveText('1');
  await expect(page.getByTestId('assistant-panel-composer-send')).toBeVisible();
  const stopped = (await answer.innerText()).trim();
  await page.waitForTimeout(400);
  expect((await answer.innerText()).trim()).toBe(stopped);
  expect(stopped.endsWith('bed.')).toBe(false);
});

test.describe('in a time zone half an hour off UTC', () => {
  test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-US' });

  test('the daily limit state shows the reset time in local time, not UTC', async ({ page }) => {
    await page.goto('/panel');
    await page.getByTestId('trigger-daily_limit').click();
    const field = page.getByTestId('assistant-panel-composer-input');
    await field.fill('hello');
    await field.press('Enter');
    await expect(page.getByTestId('assistant-panel-notice-title')).toHaveText('Daily limit reached');
    const resetsAt = (await page.getByTestId('demo-reset-at').textContent()) ?? '';
    expect(resetsAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const times = await page.evaluate((iso) => {
      const when = new Date(iso);
      const shape = { hour: 'numeric', minute: '2-digit' } as const;
      return { local: when.toLocaleTimeString(undefined, shape), utc: when.toLocaleTimeString(undefined, { ...shape, timeZone: 'UTC' }) };
    }, resetsAt);
    expect(times.local).not.toBe(times.utc);
    const body = page.getByTestId('assistant-panel-notice-body');
    await expect(body).toContainText(`at ${times.local} `);
    await expect(body).not.toContainText(times.utc);
    await expect(body).not.toContainText(resetsAt.slice(0, 16));
  });
});

test('at phone width nothing scrolls sideways or sticks out of the panel, every button is labelled and icon-only, and the host root keeps its own variables', async ({ page }) => {
  await page.setViewportSize({ width: PHONE_PANEL_WIDTH, height: 740 });
  await page.goto('/panel');
  await page.getByTestId('trigger-provider_down').click();
  await page.getByTestId('assistant-panel-composer-input').fill('hi');
  await page.getByTestId('assistant-panel-composer-input').press('Enter');
  await expect(page.getByTestId('assistant-panel-notice')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const sticking = await page.getByTestId('assistant-panel').evaluate((panel) => {
    const edge = panel.getBoundingClientRect().right + 0.5;
    return Array.from(panel.querySelectorAll<HTMLElement>('*'))
      .filter((element) => element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().right > edge)
      .map((element) => element.getAttribute('data-testid') ?? element.className.toString());
  });
  expect(sticking).toEqual([]);
  const buttons = await page.locator('button').evaluateAll((elements) =>
    elements.map((element) => ({
      label: element.getAttribute('aria-label') ?? '',
      id: element.getAttribute('data-testid') ?? '',
      text: (element as HTMLElement).innerText.trim(),
    })),
  );
  expect(buttons.length).toBeGreaterThanOrEqual(8);
  for (const button of buttons) {
    expect(button.label, button.id).not.toBe('');
    expect(button.text, button.id).toBe('');
  }
  const rootValue = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--assistant-panel').trim());
  expect(rootValue).toBe('');
  const hostValue = await page.evaluate(() => {
    document.documentElement.style.setProperty('--assistant-accent', 'rgb(1, 2, 3)');
    return getComputedStyle(document.documentElement).getPropertyValue('--assistant-accent').trim();
  });
  expect(hostValue).toBe('rgb(1, 2, 3)');
});
