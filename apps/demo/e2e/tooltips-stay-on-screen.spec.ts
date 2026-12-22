import { expect, test, type Page } from '@playwright/test';

type Escape = { testId: string; left: number; right: number; top: number; bottom: number };

const PAGES: ReadonlyArray<{ path: string; ready?: (page: Page) => Promise<void> }> = [
  { path: '/primitives' },
  { path: '/panel' },
  { path: '/messages' },
  { path: '/search' },
  { path: '/voice' },
  { path: '/changes' },
  { path: '/settings' },
  {
    path: '/compare',
    ready: async (page) => {
      await page.getByTestId('compare-input').fill('How many doors for a 2 m wardrobe?');
      await page.getByTestId('compare-send').click();
      await expect(page.getByTestId('compare-combined')).toHaveAttribute('data-status', 'done');
    },
  },
];

async function tooltipsOffScreen(page: Page): Promise<{ checked: number; escapes: Escape[] }> {
  return page.evaluate(async () => {
    const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const escapes: Escape[] = [];
    let checked = 0;
    (document.activeElement as HTMLElement | null)?.blur();
    for (const anchor of Array.from(document.querySelectorAll<HTMLElement>('.assistant-tooltip-anchor'))) {
      const button = anchor.querySelector<HTMLElement>('button');
      const tip = anchor.querySelector<HTMLElement>('[role="tooltip"]');
      if (!button || !tip || button.getClientRects().length === 0) continue;
      button.scrollIntoView({ block: 'center', inline: 'center' });
      button.focus();
      await frame();
      await frame();
      const box = tip.getBoundingClientRect();
      if (box.width > 0) {
        checked += 1;
        const width = document.documentElement.clientWidth;
        const height = document.documentElement.clientHeight;
        if (box.left < 0 || box.right > width || box.top < 0 || box.bottom > height) {
          escapes.push({ testId: tip.dataset.testid ?? '', left: box.left, right: box.right, top: box.top, bottom: box.bottom });
        }
      }
      button.blur();
    }
    return { checked, escapes };
  });
}

for (const { path, ready } of PAGES) {
  test(`every tooltip on ${path} stays inside the screen`, async ({ page }) => {
    await page.goto(path);
    await ready?.(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    const { checked, escapes } = await tooltipsOffScreen(page);
    expect(checked, `tooltips found on ${path}`).toBeGreaterThan(0);
    expect(escapes).toEqual([]);
  });
}
