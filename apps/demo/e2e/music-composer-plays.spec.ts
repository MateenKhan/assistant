import { expect, test } from '@playwright/test';
import { EDITOR_ROOT, EDITOR_WAIT_MS, watchTrouble } from './video-editor-page';

test('the music composer renders its groove pad, a pad press starts sound and the pattern plays', async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.AudioContext;
    const made: AudioContext[] = [];
    (window as unknown as { __audioContexts: AudioContext[] }).__audioContexts = made;
    const counted = window as unknown as { __soundStarts: number };
    counted.__soundStarts = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (this: AudioScheduledSourceNode, ...args: Parameters<AudioScheduledSourceNode['start']>) {
      counted.__soundStarts += 1;
      return start.apply(this, args);
    };
    window.AudioContext = class extends Native {
      constructor(options?: AudioContextOptions) {
        super(options);
        made.push(this);
      }
    };
  });
  const trouble = watchTrouble(page);
  await page.goto('/music-composer?plan=open');
  await expect(page.locator(EDITOR_ROOT), 'the composer root is on the page').toHaveCount(1, { timeout: EDITOR_WAIT_MS });
  const pads = page.getByTestId('composer-pads');
  await expect(pads, 'the groove pad renders').toBeVisible({ timeout: EDITOR_WAIT_MS });
  const pad = pads.locator('[data-testid^="composer-pad-"]:not([data-testid^="composer-pad-mark-"]):not([data-testid^="composer-pad-star-"])').first();
  await expect(pad, 'SETUP: the groove pad has pads').toBeVisible();
  const startsBefore = await page.evaluate(() => (window as unknown as { __soundStarts: number }).__soundStarts);
  await pad.click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __soundStarts: number }).__soundStarts), { message: 'a pad press starts a sound', timeout: EDITOR_WAIT_MS })
    .toBeGreaterThan(startsBefore);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __audioContexts: AudioContext[] }).__audioContexts.map((each) => each.state)), { message: 'a pad press starts an AudioContext running', timeout: EDITOR_WAIT_MS })
    .toContain('running');
  const clock = await page.evaluate(() => Math.max(0, ...(window as unknown as { __audioContexts: AudioContext[] }).__audioContexts.map((each) => each.currentTime)));
  await expect
    .poll(() => page.evaluate(() => Math.max(0, ...(window as unknown as { __audioContexts: AudioContext[] }).__audioContexts.map((each) => each.currentTime))), { message: 'the sound clock runs while the pattern plays', timeout: EDITOR_WAIT_MS })
    .toBeGreaterThan(clock);
  expect(trouble.pageErrors, 'no page errors').toEqual([]);
});
