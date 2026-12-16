import { expect, test, type Request } from '@playwright/test';

const TYPED_KEY = 'sk-ant-test-0000000000';
const ANSWER = 'Three doors will fit a two metre wardrobe.';

function sse(event: string, data: object): string {
  return `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`;
}

const STREAM = [
  sse('message_start', { message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } }),
  sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
  sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ANSWER } }),
  sse('content_block_stop', { index: 0 }),
  sse('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } }),
  sse('message_stop', {}),
].join('');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
};

test('a typed key is sent straight to Claude with the browser header, and the streamed answer shows in the chat', async ({ page }) => {
  const sent: Request[] = [];
  await page.route('https://api.anthropic.com/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    sent.push(request);
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: STREAM });
  });
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|api\.anthropic\.com)/, (route) => route.abort());

  await page.goto('/own-key');
  await page.getByTestId('assistant-panel-settings').click();
  const row = page.getByTestId('own-key-settings-keys-anthropic');
  await row.getByTestId('own-key-settings-keys-anthropic-add').click();
  await row.getByTestId('own-key-settings-keys-anthropic-field').fill(TYPED_KEY);
  await row.getByTestId('own-key-settings-keys-anthropic-save').click();
  await expect(row.getByTestId('own-key-settings-keys-anthropic-masked')).toHaveText(`••••${TYPED_KEY.slice(-4)}`);
  expect(await page.content()).not.toContain(TYPED_KEY);
  await page.keyboard.press('Escape');

  sent.length = 0;
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('How many doors for a two metre wardrobe?');
  await field.press('Enter');
  await expect(page.getByTestId('assistant-panel-messages')).toContainText(ANSWER);

  const chat = sent.filter((request) => request.url().includes('/v1/messages'));
  expect(chat.length).toBeGreaterThan(0);
  const request = chat[chat.length - 1];
  if (!request) throw new Error('No request reached /v1/messages.');
  const headers = await request.allHeaders();
  expect(headers['x-api-key']).toBe(TYPED_KEY);
  expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
  expect(JSON.parse(request.postData() ?? '{}').model).toBe('claude-haiku-5-5');
});
