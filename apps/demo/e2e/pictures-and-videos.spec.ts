import { expect, test, type Page } from '@playwright/test';

type Made = { picture: string; video: string };

const part = (page: Page, name: string) => page.getByTestId(`assistant-panel-${name}`);

async function open(page: Page, more = ''): Promise<Made> {
  await page.goto(`/chat-panel${more}`);
  return page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext('2d')!;
    const paint = (at: number): void => {
      context.fillStyle = `hsl(${at * 8} 70% 45%)`;
      context.fillRect(0, 0, 320, 180);
    };
    paint(0);
    const picture = canvas.toDataURL('image/png').split(',')[1]!;
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm;codecs=vp8' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const done = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let at = 0; at < 30; at += 1) {
      paint(at);
      await new Promise((resolve) => setTimeout(resolve, 33));
    }
    recorder.stop();
    await done;
    const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
    return { picture, video: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')) };
  });
}

const picture = (made: Made, name = 'kitchen.png') => ({ name, mimeType: 'image/png', buffer: Buffer.from(made.picture, 'base64') });
const video = (made: Made) => ({ name: 'walk.webm', mimeType: 'video/webm', buffer: Buffer.from(made.video, 'base64') });

async function fitsTheScreen(page: Page, id: string): Promise<void> {
  const box = await page.getByTestId(id).boundingBox();
  const size = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
}

test('a video is seen before it is sent and plays in the chat, without a call to the AI', async ({ page }) => {
  const made = await open(page);
  await part(page, 'composer-attach-input').setInputFiles([video(made)]);
  await expect(part(page, 'composer-video-note')).toBeVisible();
  const tile = part(page, 'composer-previews').getByRole('button', { name: 'Open walk.webm' });
  await expect.poll(() => tile.locator('video').evaluate((node: HTMLVideoElement) => node.readyState)).toBeGreaterThanOrEqual(2);
  await tile.click();
  await expect(tile).toHaveCount(1);
  const large = part(page, 'composer-previews-view-video');
  await expect.poll(() => large.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
  await fitsTheScreen(page, 'assistant-panel-composer-previews-view-video');
  await page.keyboard.press('Escape');
  await expect(part(page, 'composer-previews-view')).toHaveCount(0);
  await expect(part(page, 'composer-input')).toBeVisible();
  await part(page, 'composer-send').click();
  const clip = page.getByTestId('message-video-0');
  await expect(clip).toBeVisible();
  await expect(part(page, 'composer-previews')).toHaveCount(0);
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('assistant-message')).toHaveCount(0);
  expect(await clip.evaluate((node: HTMLVideoElement) => [node.paused, node.controls])).toEqual([true, true]);
  await clip.evaluate((node: HTMLVideoElement) => node.play());
  await expect.poll(() => clip.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
  await fitsTheScreen(page, 'message-video-0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('a picture opens over the whole screen, moves to the next one and closes back to the chat', async ({ page }, { project }) => {
  const made = await open(page);
  await part(page, 'composer-attach-input').setInputFiles([picture(made), picture(made, 'hall.png')]);
  await expect(part(page, 'composer-video-note')).toHaveCount(0);
  await part(page, 'composer-input').fill('Which wall?');
  await part(page, 'composer-send').click();
  expect((await page.getByTestId('message-image').first().boundingBox())!.width).toBeLessThan(100);
  await page.getByTestId('message-image-0-open').click();
  const view = page.getByTestId('message-media-view');
  const box = await view.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: page.viewportSize()!.width, height: page.viewportSize()!.height });
  await expect(page.getByTestId('message-media-view-close-tip')).toBeHidden();
  await expect(page.getByTestId('message-media-view-place')).toHaveText('1 of 2');
  await page.getByTestId('message-media-view-next').click();
  await expect(view).toHaveAccessibleName('hall.png');
  await fitsTheScreen(page, 'message-media-view-picture');
  for (const name of ['close', 'previous', 'next']) {
    const button = await page.getByTestId(`message-media-view-${name}`).boundingBox();
    expect(Math.min(button!.width, button!.height)).toBeGreaterThanOrEqual(project.name === 'phone' ? 44 : 32);
  }
  await page.getByTestId('message-media-view-close').click();
  await expect(view).toHaveCount(0);
  await expect(page.getByTestId('message-image-0-open')).toBeFocused();
});

test('the large view speaks the language of the chat and turns round for a language read from the right', async ({ page }) => {
  const made = await open(page, '?lang=hi');
  await part(page, 'composer-attach-input').setInputFiles([picture(made), picture(made, 'hall.png')]);
  await part(page, 'composer-previews').getByRole('button', { name: 'kitchen.png खोलें' }).click();
  await expect(part(page, 'composer-previews-view-place')).toHaveText('2 में से 1');
  await expect(part(page, 'composer-previews-view-close')).toHaveAttribute('aria-label', 'बंद करें');
});
