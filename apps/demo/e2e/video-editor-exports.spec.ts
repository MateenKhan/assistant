import { expect, test } from '@playwright/test';
import { addPictureClip, closeToolSheet, filmLengthMs, openEditor } from './video-editor-page';

const EXPORT_WAIT_MS = 120_000;
const LENGTH_SHARE = 0.1;

test.setTimeout(180_000);

test('an exported film downloads with bytes in it and reads back as long as the timeline, within a tenth', async ({ page }, info) => {
  await openEditor(page);
  await addPictureClip(page, info);
  await closeToolSheet(page, info);
  const timelineMs = await filmLengthMs(page);
  await page.getByTestId('animate-export').click();
  await page.getByTestId('animate-export-start').click();
  const download = page.getByTestId('animate-export-download');
  await expect(download, 'the finished film is offered as a download').toBeVisible({ timeout: EXPORT_WAIT_MS });
  const href = (await download.getAttribute('href')) ?? '';
  expect(href, 'SETUP: the download link has an address').not.toBe('');
  const film = await page.evaluate(async (address) => {
    const blob = await (await fetch(address)).blob();
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'metadata';
    const url = URL.createObjectURL(blob);
    try {
      video.src = url;
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error(`The film does not read back: ${video.error?.message ?? 'unknown error'}`));
      });
      if (!Number.isFinite(video.duration)) {
        video.currentTime = Number.MAX_SAFE_INTEGER;
        await new Promise((resolve) => (video.ondurationchange = resolve));
      }
      return { bytes: blob.size, type: blob.type, seconds: video.duration };
    } finally {
      URL.revokeObjectURL(url);
    }
  }, href);
  expect(film.bytes, `the downloaded film is not empty (${film.type})`).toBeGreaterThan(0);
  const filmMs = film.seconds * 1000;
  expect(Math.abs(filmMs - timelineMs), `the film lasts ${filmMs} ms against ${timelineMs} ms on the timeline`).toBeLessThanOrEqual(timelineMs * LENGTH_SHARE);
});
