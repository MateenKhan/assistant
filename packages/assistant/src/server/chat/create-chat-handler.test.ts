import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CallGate } from '../call-gate';
import { PROVIDER_KEY_NAMES } from '../env';
import { createFakeProvider, type FakeScript } from '../testing/fake-provider';
import { createChatHandler, type ChatHandlerOptions } from './create-chat-handler';
import type { ChatEvent } from './events';

const PLANTED_A = ['sk', 'ant', 'planted', 'value', 'a1b2c3d4e5f6g7h8i9'].join('-');
const PLANTED_B = ['planted', 'openai', 'value', 'zz9'].join('-');
const SIGNED_IN = async () => ({ userId: 'u1', planId: 'free' });
const HELLO = { messages: [{ role: 'user', content: 'hello' }] };

function post(body: unknown = HELLO, signal?: AbortSignal): Request {
  return new Request('http://test.invalid/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

function parseEvents(text: string): ChatEvent[] {
  return text
    .split('\n\n')
    .filter((chunk) => chunk.trim() !== '')
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as ChatEvent);
}

function textOf(events: ChatEvent[]): string {
  return events.map((event) => (event.type === 'text' ? event.delta : '')).join('');
}

function pair(first: FakeScript, second: FakeScript = { kind: 'text', chunks: ['Hi', ' there'] }) {
  const a = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script: first });
  const b = createFakeProvider({ id: 'b', keyName: 'OPENAI_API_KEY', script: second });
  return { a, b };
}

function handlerFor(rows: ReturnType<typeof pair>, extra: Partial<ChatHandlerOptions> = {}, log: string[] = []) {
  return createChatHandler({
    chain: [{ provider: 'a' }, { provider: 'b' }],
    providers: [rows.a, rows.b],
    authorize: SIGNED_IN,
    log: (line) => log.push(line),
    ...extra,
  });
}

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', PLANTED_A);
  vi.stubEnv('OPENAI_API_KEY', PLANTED_B);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('failover along the chain', () => {
  it('moves to the next provider on 429 and says so', async () => {
    const rows = pair({ kind: 'fail', status: 429 });
    const response = await handlerFor(rows)(post());
    expect(response.status).toBe(200);
    const events = parseEvents(await response.text());
    expect(events).toContainEqual({ type: 'failover', from: 'a', to: 'b', reason: 'rate_limited' });
    expect(textOf(events)).toBe('Hi there');
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('moves to the next provider on an Anthropic 529 overload', async () => {
    const rows = pair({ kind: 'fail', status: 529 });
    const events = parseEvents(await (await handlerFor(rows)(post())).text());
    expect(events).toContainEqual({ type: 'failover', from: 'a', to: 'b', reason: 'provider_down' });
    expect(textOf(events)).toBe('Hi there');
  });

  it('does not move on 401 and answers 502 provider_error', async () => {
    const rows = pair({ kind: 'fail', status: 401 });
    const response = await handlerFor(rows)(post());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ code: 'provider_error' });
    expect(rows.b.calls).toBe(0);
  });
});

describe('error contract', () => {
  it('answers 503 not_configured when no key in the chain is set', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', '  ');
    const rows = pair({ kind: 'text', chunks: ['x'] });
    const response = await handlerFor(rows)(post());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'not_configured' });
    expect(rows.a.calls + rows.b.calls).toBe(0);
  });

  it('never forwards the provider error body or message', async () => {
    const failing: FakeScript = { kind: 'fail', status: 500, message: 'upstream MSG-SECRET-41', body: '{"err":"BODY-SECRET-77"}' };
    const alone = pair(failing);
    const lone = createChatHandler({ chain: [{ provider: 'a' }], providers: [alone.a], authorize: SIGNED_IN, log: () => {} });
    const response = await lone(post());
    expect(response.status).toBe(502);
    const text = await response.text();
    expect(text).not.toContain('BODY-SECRET-77');
    expect(text).not.toContain('MSG-SECRET-41');
    const failover = await (await handlerFor(pair(failing))(post())).text();
    expect(failover).not.toContain('BODY-SECRET-77');
    expect(failover).not.toContain('MSG-SECRET-41');
  });

  it('never puts a key value in a response, event, log line or thrown message', async () => {
    const leaky: FakeScript = { kind: 'fail', status: 503, message: `bad key ${PLANTED_A}`, body: `key=${PLANTED_A}` };
    const rows = pair(leaky, { kind: 'fail', status: 500, message: `also ${PLANTED_B}`, body: PLANTED_B });
    const log: string[] = [];
    const response = await handlerFor(rows, {}, log)(post());
    const seen = [await response.text(), ...log].join('\n');
    expect(rows.a.keysSeen).toEqual([PLANTED_A]);
    expect(log.length).toBeGreaterThan(0);
    expect(seen).not.toContain(PLANTED_A);
    expect(seen).not.toContain(PLANTED_B);
    const throwing = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script: { kind: 'text', chunks: [] } });
    const broken = { ...throwing, create: (_model: string, key: string) => { throw new Error(`refused ${key}`); } };
    const lines: string[] = [];
    const handler = createChatHandler({ chain: [{ provider: 'a' }], providers: [broken], authorize: SIGNED_IN, log: (line) => lines.push(line) });
    const outcome = await handler(post());
    expect([await outcome.text(), ...lines].join('\n')).not.toContain(PLANTED_A);
  });

  it('answers 401 when chat is for signed-in users and authorize returns null', async () => {
    const rows = pair({ kind: 'text', chunks: ['x'] });
    const response = await handlerFor(rows, { authorize: async () => null })(post());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: 'not_signed_in' });
    expect(rows.a.calls).toBe(0);
  });

  it('answers 429 with resetsAt when the gate refuses', async () => {
    const resetsAt = '2026-12-17T00:00:00.000Z';
    const gate: CallGate = {
      beforeCall: async () => ({ allowed: false, code: 'daily_limit', resetsAt }),
      afterCall: async () => ({ credits: 0 }),
    };
    const rows = pair({ kind: 'text', chunks: ['x'] });
    const response = await handlerFor(rows, { gate })(post());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ code: 'daily_limit', resetsAt });
    expect(rows.a.calls).toBe(0);
  });
});

describe('usage and abort', () => {
  it('passes the usage to afterCall and reports its credits', async () => {
    const afterCall = vi.fn(async () => ({ credits: 3 }));
    const gate: CallGate = { beforeCall: async () => ({ allowed: true, remaining: 5 }), afterCall };
    const rows = pair({ kind: 'text', chunks: ['ok'], inputTokens: 11, outputTokens: 7 });
    const events = parseEvents(await (await handlerFor(rows, { gate })(post())).text());
    expect(afterCall).toHaveBeenCalledTimes(1);
    expect(afterCall.mock.calls[0]).toEqual([
      expect.objectContaining({ userId: 'u1', planId: 'free', provider: 'a', model: 'a-model' }),
      { inputTokens: 11, outputTokens: 7 },
    ]);
    expect(events).toContainEqual({
      type: 'usage',
      inputTokens: 11,
      outputTokens: 7,
      credits: 3,
      provider: 'a',
      model: 'a-model',
      firstWordMs: expect.any(Number),
      totalMs: expect.any(Number),
    });
  });

  const SLOW: FakeScript = { kind: 'text', chunks: ['one', 'two', 'three', 'four', 'five', 'six'], delayMs: 40 };

  async function drain(reader: ReadableStreamDefaultReader<Uint8Array>): Promise<string> {
    const decoder = new TextDecoder();
    let text = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return text;
        text += decoder.decode(value);
      }
    } catch {
      return text;
    }
  }

  it('stops the provider stream when the request is aborted', async () => {
    const rows = pair(SLOW);
    const client = new AbortController();
    const response = await handlerFor(rows)(post(HELLO, client.signal));
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toContain('"type":"model"');
    client.abort();
    const rest = await drain(reader);
    expect(rows.a.aborted).toBe(true);
    expect(rows.a.sentChunks).toBeLessThan(6);
    expect(rest).not.toContain('"type":"done"');
  });

  it('stops the provider stream when the reader of the response cancels', async () => {
    const rows = pair(SLOW);
    const response = await handlerFor(rows)(post());
    const reader = response.body!.getReader();
    await reader.read();
    await reader.cancel();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(rows.a.aborted).toBe(true);
    expect(rows.a.sentChunks).toBeLessThan(6);
  });
});
