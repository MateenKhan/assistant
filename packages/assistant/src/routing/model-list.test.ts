import { expect, test, vi } from 'vitest';
import { listModels, retrieveDetails } from './model-list';

test('Gemini lookup uses the provider header, follows pages and excludes non-chat models', async () => {
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toMatch(/^https:\/\/generativelanguage.googleapis.com\/v1beta\/models/);
    expect(url).not.toContain('fixture');
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe('fixture');
    expect(init.redirect).toBe('error');
    const model = { name: 'models/gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash-Lite', supportedGenerationMethods: ['generateContent'] };
    if (url.includes('pageToken=next')) return Response.json({ models: [model] });
    return Response.json({ models: [model, { name: 'models/vector', supportedGenerationMethods: ['embedContent'] }], nextPageToken: 'next' });
  });
  const items = await listModels('google', 'fixture', undefined, new AbortController().signal, fetch);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(items).toEqual([{ id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' }]);
});

test('free route restrictions apply to discovered options and errors do not include secrets', async () => {
  const signal = new AbortController().signal;
  const send = vi.fn(async () => Response.json({ data: [{ id: 'org/model:free', name: 'Chat' }, { id: 'org/paid' }] }));
  const models = await listModels('openrouter', 'fixture', undefined, signal, send);
  expect(models.map(row => row.id)).toEqual(['org/model:free']);
  await expect(listModels('cloudflare', 'fixture', '../x', signal, send)).rejects.toThrow(/account/i);
  expect(send).toHaveBeenCalledTimes(1);
  await expect(listModels('openai', 'fixture', undefined, signal, async () => new Response('fixture', { status: 401 }))).rejects.toThrow(/key/i);
});

test('retrieves context and account information separately from model prices', async () => {
  const fetch = vi.fn(async (url: string) => url.endsWith('/key')
    ? Response.json({ data: { limit_remaining: 3, usage_daily: 1.2 } })
    : Response.json({ data: [{ id: 'org/chat', context_length: 8192, pricing: { prompt: '0.000001', completion: '0.000004' } }] }));
  const details = await retrieveDetails('openrouter-paid', 'fixture', undefined, new AbortController().signal, fetch);
  expect(details.choices[0]).toMatchObject({ context: 8192, price: { in: 1, out: 4 } });
  expect(details.account).toContain('3');
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('Gemini shows input and output limits without inventing quota or sending a prompt', async () => {
  const send = vi.fn(async () => Response.json({ models: [{ name: 'models/gemini-3.5-flash-lite', inputTokenLimit: 1000, outputTokenLimit: 500, supportedGenerationMethods: ['generateContent'] }] }));
  const details = await retrieveDetails('google', 'fixture', undefined, new AbortController().signal, send);
  expect(details.choices[0]).toMatchObject({ input: 1000, output: 500 });
  expect(details.account).toBeUndefined();
  expect(send).toHaveBeenCalledTimes(1);
});

test('reports provider status and retry guidance without echoing a response body', async () => {
  for (const status of [400, 401, 403, 404, 429, 503]) {
    const result = listModels('google', 'private-value', undefined, new AbortController().signal,
      async () => new Response('private-value', { status, headers: { 'retry-after': '20' } }));
    await expect(result).rejects.toThrow(String(status));
    await expect(result).rejects.not.toThrow('private-value');
  }
});
