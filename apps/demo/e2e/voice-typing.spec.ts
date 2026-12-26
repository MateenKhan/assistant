import { expect, test, type Page } from '@playwright/test';

async function openWithVoiceTyping(page: Page, more = ''): Promise<void> {
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start(): void {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'two door wardrobe', confidence: 0.9 }], { isFinal: true })] }), 50);
      }
      stop(): void {
        setTimeout(() => this.onend?.(), 50);
      }
      abort(): void {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
  });
  await page.clock.setFixedTime(new Date('2026-12-26T08:30:00'));
  await page.goto(`/chat-panel?voice=typing${more}`);
}

const part = (page: Page, name: string) => page.getByTestId(`assistant-panel-${name}`);

async function middleOf(page: Page, name: string): Promise<{ x: number; y: number }> {
  const box = await part(page, name).boundingBox();
  if (!box) throw new Error(`${name} is not on the screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('in a new empty chat the mic only types: the words wait in the question box until the person sends them', async ({ page }) => {
  await openWithVoiceTyping(page);
  await expect(part(page, 'empty-greeting')).toHaveText('Good morning');
  const [mic, send] = [await middleOf(page, 'composer-mic'), await middleOf(page, 'composer-send')];
  expect(Math.abs(mic.y - send.y)).toBeLessThan(2);
  expect(mic.x).toBeLessThan(send.x);
  await part(page, 'composer-input').fill('Show me a');
  await part(page, 'composer-mic').click();
  await expect(part(page, 'composer-voice-words')).toHaveText('two door wardrobe');
  await expect(part(page, 'composer-voice-send')).toHaveCount(0);
  await part(page, 'composer-voice-accept').click();
  await expect(part(page, 'composer-input')).toHaveValue('Show me a two door wardrobe');
  await expect(part(page, 'empty-greeting')).toBeVisible();
  await part(page, 'composer-send').click();
  await expect(part(page, 'empty')).toHaveCount(0);
  await expect(page.getByTestId('chat-panel-messages')).toContainText('Show me a two door wardrobe');
});

test('voice typing speaks the language of the chat and fits the window', async ({ page }) => {
  await openWithVoiceTyping(page, '&lang=hi');
  await expect(part(page, 'empty-greeting')).toHaveText('सुप्रभात');
  await part(page, 'composer-mic').click();
  await expect(part(page, 'composer-voice-accept')).toHaveAttribute('aria-label', 'रोकें और संदेश में जोड़ें');
  await expect(part(page, 'composer-voice-cancel')).toHaveAttribute('aria-label', 'रद्द करें, ये शब्द हटाएँ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  for (const name of ['composer-voice-accept', 'composer-voice-cancel', 'composer-voice-words']) await expect(part(page, name)).toBeInViewport({ ratio: 1 });
});
