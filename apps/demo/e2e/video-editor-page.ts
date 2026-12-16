import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

export const HOST_BODY = { fontFamily: 'Georgia, serif', margin: '12px' } as const;
export const EDITOR_ROOT = '.airtajal-video-editor';
export const EDITOR_WAIT_MS = 30_000;

export type PageTrouble = { readonly consoleErrors: string[]; readonly pageErrors: string[] };

export function isPhone(info: TestInfo): boolean {
  return info.project.name === 'phone';
}

export function watchTrouble(page: Page): PageTrouble {
  const trouble: PageTrouble = { consoleErrors: [], pageErrors: [] };
  page.on('console', (message) => {
    if (message.type() === 'error') trouble.consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => trouble.pageErrors.push(error.message));
  return trouble;
}

export async function openEditor(page: Page, plan: 'default' | 'open' = 'default'): Promise<Locator> {
  await page.goto(plan === 'open' ? '/video-editor?plan=open' : '/video-editor');
  const root = page.locator(EDITOR_ROOT);
  await expect(root, 'the editor root is on the page').toHaveCount(1, { timeout: EDITOR_WAIT_MS });
  await expect(page.getByTestId('animate-toolbar'), 'the editor toolbar renders').toBeVisible({ timeout: EDITOR_WAIT_MS });
  return root;
}

export function toolButton(page: Page, info: TestInfo, toolId: string): Locator {
  return page.getByTestId(isPhone(info) ? `animate-phone-tool-${toolId}` : `animate-tool-${toolId}`);
}

export function playButton(page: Page): Locator {
  return page.getByTestId('animate-play');
}

export async function playheadMs(page: Page): Promise<number> {
  const words = (await page.getByTestId('animate-time').textContent()) ?? '';
  const found = /([\d.]+)\s*\/\s*([\d.]+)/.exec(words);
  if (!found) throw new Error(`The time readout "${words}" has no play time.`);
  return Math.round(Number(found[1]) * 1000);
}

export async function filmLengthMs(page: Page): Promise<number> {
  const words = (await page.getByTestId('animate-time').textContent()) ?? '';
  const found = /([\d.]+)\s*\/\s*([\d.]+)/.exec(words);
  if (!found) throw new Error(`The time readout "${words}" has no film length.`);
  return Math.round(Number(found[2]) * 1000);
}

export async function pictureFile(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas context.');
    context.fillStyle = '#c0392b';
    context.fillRect(0, 0, 320, 180);
    context.fillStyle = '#ffffff';
    context.fillRect(100, 50, 120, 80);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  });
  return { name: 'red-card.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

export async function addPictureClip(page: Page, info: TestInfo): Promise<void> {
  await toolButton(page, info, 'media').click();
  await page.getByTestId('animate-media-pill-device').click();
  const input = page.getByTestId('animate-media-input');
  await expect(input, 'SETUP: the media tool offers a file input').toHaveCount(1, { timeout: EDITOR_WAIT_MS });
  await input.setInputFiles(await pictureFile(page));
  await expect(page.locator('[data-testid^="animate-video-clip-"]:not([data-testid$="-start"]):not([data-testid$="-end"])'), 'the picture lands on the timeline as a clip').not.toHaveCount(0, { timeout: EDITOR_WAIT_MS });
  await expect.poll(() => filmLengthMs(page), { message: 'the film has a length once the clip is in', timeout: EDITOR_WAIT_MS }).toBeGreaterThan(0);
}

export async function closeToolSheet(page: Page, info: TestInfo): Promise<void> {
  if (!isPhone(info)) return;
  const close = page.getByTestId('animate-phone-sheet-close');
  if (await close.isVisible()) await close.click();
}
