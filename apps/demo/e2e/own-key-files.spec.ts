import { expect, test, type Page } from '@playwright/test';

const PANEL = 'assistant-panel';
const CLAUDE_KEY = 'sk-ant-test-0000000000';
const GEMINI_KEY = 'gemini-test-0000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const VIDEO = { name: 'walk.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a real video, only its type counts here') };
const PHOTO = { name: 'room.png', mimeType: 'image/png', buffer: PNG };

type Body = { model?: string; contents?: { parts: { inlineData?: { mimeType: string } }[] }[]; messages?: { content: { type: string }[] }[] };
type Wire = { google: Body[]; claude: Body[] };

const event = (data: { type: string }) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`;

const CLAUDE_CALL = [
  { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'This is a small hall.' } },
  { type: 'content_block_stop', index: 0 },
  { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't1', name: 'draw_room', input: {} } },
  { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"width":12,"length":10}' } },
  { type: 'content_block_stop', index: 1 },
  { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 9 } },
  { type: 'message_stop' },
].map(event).join('');

const GEMINI_WORDS = `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'The video shows a hall.' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2 } })}\n\n`;

async function open(page: Page): Promise<Wire> {
  const wire: Wire = { google: [], claude: [] };
  const answer = (list: Body[], body: string) => async (route: Parameters<Parameters<Page['route']>[1]>[0]) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    list.push(route.request().postDataJSON() as Body);
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body });
  };
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
  await page.route('https://api.anthropic.com/**', answer(wire.claude, CLAUDE_CALL));
  await page.route('https://generativelanguage.googleapis.com/**', answer(wire.google, GEMINI_WORDS));
  await page.goto('/own-key-files');
  return wire;
}

async function addKeys(page: Page, keys: Readonly<Record<string, string>>): Promise<void> {
  await page.getByTestId(`${PANEL}-add-key`).click();
  await expect(page.getByTestId('own-key-settings-pay-credits')).toHaveCount(0);
  for (const [provider, key] of Object.entries(keys)) {
    const row = `own-key-settings-keys-${provider}`;
    await page.getByTestId(`${row}-add`).click();
    await page.getByTestId(`${row}-field`).fill(key);
    await page.getByTestId(`${row}-save`).click();
    await expect(page.getByTestId(`${row}-masked`)).toBeVisible();
  }
  await page.getByTestId(`${PANEL}-sheet-close`).click();
  await expect(page.getByTestId(`${PANEL}-add-key`)).toHaveCount(0);
}

const model = (page: Page) => page.getByTestId(`${PANEL}-model-input`);

async function offered(page: Page): Promise<string[]> {
  await model(page).click();
  const list = page.getByTestId(`${PANEL}-model-list`);
  await expect(list).toBeInViewport({ ratio: 1 });
  const names = await list.getByRole('option').allTextContents();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  return names;
}

const attach = (page: Page, file: typeof VIDEO) => page.getByTestId(`${PANEL}-composer-attach-input`).setInputFiles(file);

test('a video leaves only the models that read video, and goes to one of them', async ({ page }) => {
  const wire = await open(page);
  await addKeys(page, { anthropic: CLAUDE_KEY, google: GEMINI_KEY });
  await model(page).click();
  await page.getByTestId(`${PANEL}-model-option-anthropic/claude-haiku-5-5`).click();
  await expect(model(page)).toHaveValue('claude-haiku-5-5');
  expect((await offered(page)).filter((name) => name.startsWith('claude'))).toHaveLength(3);

  await attach(page, VIDEO);
  await expect(model(page)).toHaveValue(/^gemini/);
  const names = await offered(page);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((name) => name.startsWith('gemini'))).toBe(true);

  await page.getByTestId(`${PANEL}-composer-input`).fill('What is in this video?');
  await page.getByTestId(`${PANEL}-composer-send`).click();
  await expect(page.getByTestId(`${PANEL}-messages`)).toContainText('The video shows a hall.');
  expect(wire.claude).toHaveLength(0);
  expect(wire.google.at(-1)?.contents?.[0]?.parts[1]?.inlineData?.mimeType).toBe('video/mp4');
});

test('a video with no key that reads video says which key to add, and taking it away clears the line', async ({ page }) => {
  await open(page);
  await addKeys(page, { anthropic: CLAUDE_KEY });
  await attach(page, VIDEO);
  await expect(page.getByTestId(`${PANEL}-composer-note`)).toHaveText('None of your saved keys can read a video. Add a key for Gemini in AI settings.');
  await page.getByTestId(`${PANEL}-composer-previews`).getByRole('button', { name: 'Remove walk.mp4' }).click();
  await expect(page.getByTestId(`${PANEL}-composer-note`)).toHaveCount(0);
  await expect(model(page)).toHaveValue('claude-haiku-5-5');
});

test('a photo goes to Claude, and the change it proposes is applied only after a yes', async ({ page }) => {
  const wire = await open(page);
  await addKeys(page, { anthropic: CLAUDE_KEY });
  await attach(page, PHOTO);
  await page.getByTestId(`${PANEL}-composer-input`).fill('Draw this room, 12 by 10 ft');
  await page.getByTestId(`${PANEL}-composer-send`).click();
  const messages = page.getByTestId(`${PANEL}-messages`);
  await expect(messages).toContainText('This is a small hall.');
  await expect(messages).toContainText('Room 12 × 10 ft');
  await expect(page.getByTestId('rooms')).toHaveText('');
  expect(wire.claude.at(-1)?.messages?.[0]?.content.map((part) => part.type)).toEqual(['text', 'image']);
  await messages.getByRole('button', { name: 'Approve all' }).click();
  await expect(page.getByTestId('rooms')).toHaveText('Room 12 × 10 ft');
});

test('nothing in the question box is cut off or scrolls sideways with the model list', async ({ page }) => {
  await open(page);
  await addKeys(page, { anthropic: CLAUDE_KEY });
  await attach(page, PHOTO);
  const box = page.getByTestId(`${PANEL}-composer`);
  expect(await box.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  for (const part of ['attach', 'send']) await expect(page.getByTestId(`${PANEL}-composer-${part}`)).toBeInViewport({ ratio: 1 });
  await expect(model(page)).toBeInViewport({ ratio: 1 });
});

for (const place of ['composer-input', 'empty', 'header'] as const) {
  test(`a photo dropped on the ${place} of a new chat is attached and never opens in place of the page`, async ({ page }) => {
    await open(page);
    const handled = await page.getByTestId(`${PANEL}-${place}`).evaluate((element, base64) => {
      const bytes = Uint8Array.from(atob(base64), (one) => one.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], 'dropped.png', { type: 'image/png' }));
      return ['dragenter', 'dragover', 'drop'].map((type) => element.dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true })));
    }, PNG.toString('base64'));
    expect(handled.slice(1)).toEqual([false, false]);
    const buttons = page.getByTestId(`${PANEL}-composer-previews`).getByRole('button');
    await expect(buttons).toHaveCount(2);
    await expect(buttons.first()).toHaveAccessibleName('Open dropped.png');
    await expect(buttons.last()).toHaveAccessibleName('Remove dropped.png');
  });
}
