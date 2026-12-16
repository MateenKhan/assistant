import { expect, test } from '@playwright/test';

const PROBE_FONT = '24px "Build Probe Satisfy"';

test('the video editor entry ships a font, a worker and a worklet that work from the built package', async ({ page }) => {
  const failedRequests: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('/build-probe');
  await expect(page.getByTestId('build-probe-font')).toHaveText('ok: loaded');
  await expect(page.getByTestId('build-probe-worker')).toHaveText('ok: 42');
  await expect(page.getByTestId('build-probe-worklet')).toHaveText('ok: 0.25');
  expect(await page.evaluate((font) => document.fonts.check(font), PROBE_FONT)).toBe(true);
  const sampleFont = await page.getByTestId('build-probe-sample').evaluate((node) => getComputedStyle(node).fontFamily);
  expect(sampleFont).toContain('Build Probe Satisfy');
  expect(failedRequests).toEqual([]);
});
