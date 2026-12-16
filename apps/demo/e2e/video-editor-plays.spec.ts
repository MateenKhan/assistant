import { expect, test } from '@playwright/test';
import { addPictureClip, closeToolSheet, EDITOR_WAIT_MS, openEditor, playButton, playheadMs } from './video-editor-page';

const STILL_MS = 600;

test('a clip added to the editor plays: the play line moves while playing and holds still once paused', async ({ page }, info) => {
  await openEditor(page);
  await addPictureClip(page, info);
  await closeToolSheet(page, info);
  const before = await playheadMs(page);
  await playButton(page).click();
  await expect.poll(() => playheadMs(page), { message: 'the play line advances while playing', timeout: EDITOR_WAIT_MS }).toBeGreaterThan(before);
  await playButton(page).click();
  const paused = await playheadMs(page);
  await page.waitForTimeout(STILL_MS);
  expect(await playheadMs(page), 'the play line holds still after pause').toBe(paused);
});
