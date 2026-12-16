import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

const PHONE_MIC_PX = 52;

async function fakeRecognition(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const host = window as unknown as Record<string, unknown>;
    const streams: MediaStream[] = [];
    host.__voiceStreams = streams;
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await real(constraints);
      streams.push(stream);
      return stream;
    };
    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start(): void {
        setTimeout(() => {
          const result = Object.assign([{ transcript: 'two door wardrobe' }], { isFinal: false });
          this.onresult?.({ resultIndex: 0, results: [result] });
        }, 200);
      }
      stop(): void {}
      abort(): void {}
    }
    host.SpeechRecognition = FakeRecognition;
    host.webkitSpeechRecognition = FakeRecognition;
  });
}

async function linePixels(page: Page): Promise<{ data: string; inked: number }> {
  return page.getByTestId('voice-composer-voice-line').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) return { data: '', inked: 0 };
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let inked = 0;
    for (let index = 3; index < pixels.length; index += 4) if ((pixels[index] ?? 0) > 0) inked += 1;
    return { data: canvas.toDataURL(), inked };
  });
}

test('the mic draws a sound line from the microphone that moves, and stop releases the microphone', async ({ page }, info) => {
  await fakeRecognition(page);
  await page.goto('/voice');
  const mic = page.getByTestId('voice-composer-mic');
  await expect(mic).toBeVisible();
  const box = await mic.boundingBox();
  if (!box) throw new Error('The mic has no box on screen.');
  if (info.project.name === 'phone') {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(PHONE_MIC_PX);
  } else {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
  }
  await mic.click();
  await expect(page.getByTestId('voice-composer-voice-words')).toHaveText('two door wardrobe');
  await expect(page.getByTestId('voice-composer-voice-line')).toBeVisible();
  await expect.poll(async () => (await linePixels(page)).inked).toBeGreaterThan(0);
  const first = await linePixels(page);
  await page.waitForTimeout(600);
  const second = await linePixels(page);
  expect(second.data).not.toBe(first.data);
  const live = await page.evaluate(() =>
    ((window as unknown as { __voiceStreams: MediaStream[] }).__voiceStreams ?? []).flatMap((stream) =>
      stream.getTracks().map((track) => track.readyState),
    ),
  );
  expect(live.length).toBeGreaterThan(0);
  expect(live.every((state) => state === 'live')).toBe(true);
  await page.getByTestId('voice-composer-voice-send').click();
  await expect(page.getByTestId('voice-line-you')).toHaveText('two door wardrobe');
  const after = await page.evaluate(() =>
    (window as unknown as { __voiceStreams: MediaStream[] }).__voiceStreams.flatMap((stream) =>
      stream.getTracks().map((track) => track.readyState),
    ),
  );
  expect(after.every((state) => state === 'ended')).toBe(true);
});
