import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import { createServerTransport } from './server-transport';

const encoder = new TextEncoder();

function streamOf(chunks: readonly string[], hold = false): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (!hold) controller.close();
    },
  });
}

function fakeFetch(response: () => Response, seen: { init?: RequestInit } = {}): typeof fetch {
  return async (_input, init) => {
    seen.init = init;
    const signal = init?.signal;
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    return response();
  };
}

async function collect(events: AsyncIterable<ChatEvent>): Promise<ChatEvent[]> {
  const all: ChatEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

const sse = (event: ChatEvent): string => `data: ${JSON.stringify(event)}\n\n`;

describe('createServerTransport', () => {
  it('joins an event split across chunks and splits a chunk holding several events', async () => {
    const whole = sse({ type: 'model', provider: 'p', model: 'm' }) + sse({ type: 'text', delta: 'Hel' });
    const split = sse({ type: 'text', delta: 'lo there' });
    const chunks = [whole + split.slice(0, 9), split.slice(9, 20), split.slice(20) + sse({ type: 'done' })];
    const transport = createServerTransport({ url: '/chat', fetch: fakeFetch(() => new Response(streamOf(chunks))) });
    const events = await collect(transport.send([{ role: 'user', content: 'hi' }]));
    expect(events).toEqual([
      { type: 'model', provider: 'p', model: 'm' },
      { type: 'text', delta: 'Hel' },
      { type: 'text', delta: 'lo there' },
      { type: 'done' },
    ]);
  });

  it('posts the messages as JSON with the given headers', async () => {
    const seen: { init?: RequestInit } = {};
    const transport = createServerTransport({
      url: '/chat',
      headers: () => ({ authorization: 'Bearer t' }),
      fetch: fakeFetch(() => new Response(streamOf([sse({ type: 'done' })])), seen),
    });
    await collect(transport.send([{ role: 'user', content: 'hi' }]));
    expect(seen.init?.method).toBe('POST');
    expect(JSON.parse(String(seen.init?.body))).toEqual({ messages: [{ role: 'user', content: 'hi' }] });
    expect((seen.init?.headers as Record<string, string>).authorization).toBe('Bearer t');
  });

  it('stops reading when the caller aborts mid-answer', async () => {
    const controller = new AbortController();
    const body = streamOf([sse({ type: 'text', delta: 'one' })], true);
    const transport = createServerTransport({ url: '/chat', fetch: fakeFetch(() => new Response(body)) });
    const events: ChatEvent[] = [];
    for await (const event of transport.send([{ role: 'user', content: 'hi' }], { signal: controller.signal })) {
      events.push(event);
      if (event.type === 'text') {
        controller.abort();
      }
    }
    expect(events.filter((event) => event.type === 'text')).toHaveLength(1);
    expect(events.at(-1)).toEqual({ type: 'error', code: 'aborted' });
  });

  it('maps a 429 to a limit error that keeps the reset time', async () => {
    const resetsAt = '2026-12-17T00:00:00.000Z';
    const refusal = (): Response => new Response(JSON.stringify({ code: 'daily_limit', resetsAt }), { status: 429 });
    const transport = createServerTransport({ url: '/chat', fetch: fakeFetch(refusal) });
    expect(await collect(transport.send([{ role: 'user', content: 'hi' }]))).toEqual([
      { type: 'error', code: 'daily_limit', resetsAt },
    ]);
  });

  it.each([
    [401, 'not_signed_in'],
    [403, 'chat_disabled'],
    [502, 'provider_error'],
    [503, 'not_configured'],
  ] as const)('maps HTTP %i to %s', async (status, code) => {
    const transport = createServerTransport({ url: '/chat', fetch: fakeFetch(() => new Response('{}', { status })) });
    expect(await collect(transport.send([{ role: 'user', content: 'hi' }]))).toEqual([{ type: 'error', code }]);
  });
});
