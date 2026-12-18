import { expect, test, type Page, type Request } from '@playwright/test';

const TYPED_KEY = 'sk-ant-test-0000000000';
const ANSWER = 'Three doors will fit a two metre wardrobe.';
const ENTRY_TEXT = 'A two metre wardrobe takes three doors of about 660 mm.';
const GROUNDED_SYSTEM = `Knowledge entries for Demo. Answer only from the knowledge entries below.\n${ENTRY_TEXT}`;
const SOURCE = { id: 'wardrobe-doors', title: 'Doors for a wardrobe', link: 'https://example.com/help/doors', kind: 'guide' };
const SUGGESTIONS = ['How many doors for a wardrobe?', 'How do I add a shelf?'];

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

const GROUND_REPLIES: Record<string, { status: number; body: object }> = {
  answer: { status: 200, body: { kind: 'answer', sources: [SOURCE], system: GROUNDED_SYSTEM, maxOutputTokens: 600 } },
  offTopic: {
    status: 200,
    body: { kind: 'notice', events: [{ type: 'notice', reason: 'off_topic', text: 'I can only help with questions about Demo. Try one of these:', suggestions: SUGGESTIONS }, { type: 'done' }] },
  },
  down: { status: 503, body: { code: 'internal' } },
};

type Wire = { provider: Request[]; ground: Request[] };

async function openWithKey(page: Page, reply: keyof typeof GROUND_REPLIES): Promise<Wire> {
  const wire: Wire = { provider: [], ground: [] };
  await page.route('https://api.anthropic.com/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    wire.provider.push(request);
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: STREAM });
  });
  await page.route('**/api/assistant/ground', async (route) => {
    wire.ground.push(route.request());
    const { status, body } = GROUND_REPLIES[reply] ?? GROUND_REPLIES.down!;
    return route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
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
  wire.provider.length = 0;
  return wire;
}

async function ask(page: Page, question: string): Promise<void> {
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill(question);
  await field.press('Enter');
}

function chatRequests(wire: Wire): Request[] {
  return wire.provider.filter((request) => request.url().includes('/v1/messages'));
}

test('a typed key is sent straight to Claude with the browser header, and the streamed answer shows in the chat', async ({ page }) => {
  const wire = await openWithKey(page, 'answer');
  await ask(page, 'How many doors for a two metre wardrobe?');
  await expect(page.getByTestId('assistant-panel-messages')).toContainText(ANSWER);

  const chat = chatRequests(wire);
  expect(chat.length).toBeGreaterThan(0);
  const request = chat[chat.length - 1];
  if (!request) throw new Error('No request reached /v1/messages.');
  const headers = await request.allHeaders();
  expect(headers['x-api-key']).toBe(TYPED_KEY);
  expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
  expect(JSON.parse(request.postData() ?? '{}').model).toBe('claude-haiku-5-5');
});

test('a grounded question asks the app once, then Claude once with the entries, thinking off, and shows the sources', async ({ page }) => {
  const wire = await openWithKey(page, 'answer');
  await ask(page, 'How many doors for a two metre wardrobe?');
  const answer = page.getByTestId('assistant-message').last();
  await expect(answer).toContainText(ANSWER);
  await expect(answer.getByTestId('message-sources')).toBeVisible();
  await expect(answer.getByTestId('message-source-wardrobe-doors-link')).toHaveText(SOURCE.title);

  expect(wire.ground).toHaveLength(1);
  expect(JSON.parse(wire.ground[0]?.postData() ?? '{}').messages.at(-1).content).toBe('How many doors for a two metre wardrobe?');
  const chat = chatRequests(wire);
  expect(chat).toHaveLength(1);
  const body = JSON.parse(chat[0]?.postData() ?? '{}');
  expect(JSON.stringify(body.system)).toContain(ENTRY_TEXT);
  expect(body.max_tokens).toBe(600);
  expect(body.thinking).toEqual({ type: 'disabled' });
  expect(body.output_config).toEqual({ effort: 'low' });
});

test('an off-topic question shows the notice with suggestions and never reaches Claude', async ({ page }) => {
  const wire = await openWithKey(page, 'offTopic');
  await ask(page, 'what is the weather');
  const notice = page.getByTestId('notice-message').last();
  await expect(notice).toHaveAttribute('data-reason', 'off_topic');
  await expect(notice.getByTestId('notice-suggestions').locator('li')).toHaveCount(SUGGESTIONS.length);
  await expect(notice.getByTestId('notice-suggestion-0')).toContainText(SUGGESTIONS[0]!);
  expect(wire.ground).toHaveLength(1);
  expect(chatRequests(wire)).toHaveLength(0);
});

test('when the app cannot ground the question, an error shows and Claude is never asked', async ({ page }) => {
  const wire = await openWithKey(page, 'down');
  await ask(page, 'How many doors for a two metre wardrobe?');
  await expect(page.getByTestId('assistant-panel-notice')).toHaveAttribute('data-state', 'providersDown');
  expect(wire.ground).toHaveLength(1);
  expect(chatRequests(wire)).toHaveLength(0);
  await expect(page.getByTestId('assistant-panel-messages')).not.toContainText(ANSWER);
});

test('with no key saved, the notice asks for a key and opens the AI settings', async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
  await page.goto('/own-key');
  await ask(page, 'How do I add a shelf?');
  const notice = page.getByTestId('assistant-panel-notice');
  await expect(notice).toHaveAttribute('data-state', 'noKey');
  await expect(page.getByTestId('assistant-panel-notice-title')).toHaveText('Add your own AI key');
  await expect(page.getByTestId('assistant-panel-notice-body')).not.toContainText('site owner');
  await page.getByTestId('assistant-panel-notice-openSettings').click();
  await expect(page.getByTestId('own-key-settings-keys-anthropic')).toBeVisible();
});

test('a key the provider refuses gets its own notice, not a sign-in request', async ({ page }) => {
  await openWithKey(page, 'answer');
  await page.route('https://api.anthropic.com/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      status: 401,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }),
    });
  });
  await ask(page, 'How many doors for a two metre wardrobe?');
  await expect(page.getByTestId('assistant-panel-notice')).toHaveAttribute('data-state', 'keyRefused');
  await expect(page.getByTestId('assistant-panel-notice-signIn')).toHaveCount(0);
  await expect(page.getByTestId('assistant-panel-notice-openSettings')).toBeVisible();
});
