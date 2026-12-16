import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompareEvent } from '../../compare/compare-events';
import type { CallContext, CallGate } from '../call-gate';
import { PROVIDER_KEY_NAMES } from '../env';
import { createFakeProvider, type FakeScript } from '../testing/fake-provider';
import { createCompareHandler, type CompareHandlerOptions } from './create-compare-handler';

const PLANTED_A = ['sk', 'ant', 'planted', 'value', 'a1b2c3d4e5f6g7h8i9'].join('-');
const PLANTED_B = ['planted', 'openai', 'value', 'zz9'].join('-');
const PLANTED_C = ['planted', 'google', 'value', 'qq7'].join('-');
const HELLO = { messages: [{ role: 'user', content: 'hello' }] };
const RANKS: Readonly<Record<string, number>> = { 'cheap-model': 1, 'mid-model': 2, 'dear-model': 3 };

function post(body: unknown = HELLO, signal?: AbortSignal): Request {
  return new Request('http://test.invalid/compare', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

function parseEvents(text: string): CompareEvent[] {
  return text
    .split('\n\n')
    .filter((chunk) => chunk.trim() !== '')
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as CompareEvent);
}

function textOf(events: CompareEvent[], model: string, part = 'answer'): string {
  return events.map((event) => (event.type === 'text' && event.model === model && event.part === part ? event.delta : '')).join('');
}

const say = (word: string, delayMs = 0): FakeScript => ({ kind: 'text', chunks: [word, ' done'], delayMs, inputTokens: 10, outputTokens: 5 });

function trio(scripts: { cheap?: FakeScript; mid?: FakeScript; dear?: FakeScript } = {}) {
  return {
    cheap: createFakeProvider({ id: 'cheap', keyName: 'GOOGLE_GENERATIVE_AI_API_KEY', modelId: 'cheap-model', script: scripts.cheap ?? say('cheap') }),
    mid: createFakeProvider({ id: 'mid', keyName: 'OPENAI_API_KEY', modelId: 'mid-model', script: scripts.mid ?? say('mid') }),
    dear: createFakeProvider({ id: 'dear', keyName: 'ANTHROPIC_API_KEY', modelId: 'dear-model', script: scripts.dear ?? say('dear') }),
  };
}

function handlerFor(rows: ReturnType<typeof trio>, extra: Partial<CompareHandlerOptions> = {}) {
  return createCompareHandler({
    models: [{ provider: 'cheap' }, { provider: 'mid' }, { provider: 'dear' }],
    providers: [rows.cheap, rows.mid, rows.dear],
    chatAccess: 'everyone',
    costRank: (modelId) => RANKS[modelId] ?? 0,
    log: () => undefined,
    ...extra,
  });
}

function countingGate(refuse: ReadonlySet<string> = new Set()): CallGate & { before: CallContext[]; after: CallContext[] } {
  const before: CallContext[] = [];
  const after: CallContext[] = [];
  return {
    before,
    after,
    beforeCall: async (context) => {
      before.push(context);
      return refuse.has(context.model) ? { allowed: false, code: 'daily_limit' } : { allowed: true, remaining: 5 };
    },
    afterCall: async (context) => {
      after.push(context);
      return { credits: 3 };
    },
  };
}

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', PLANTED_A);
  vi.stubEnv('OPENAI_API_KEY', PLANTED_B);
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', PLANTED_C);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('compare handler', () => {
  it('makes the costliest model the leader by default and lets it write the combined answer', async () => {
    const rows = trio();
    const events = parseEvents(await (await handlerFor(rows)(post())).text());
    expect(events[0]).toMatchObject({ type: 'models', leader: 'dear-model' });
    const combinedBy = new Set(events.flatMap((event) => (event.type === 'text' && event.part === 'combined' ? [event.model] : [])));
    expect([...combinedBy]).toEqual(['dear-model']);
    expect(rows.dear.calls).toBe(2);
    expect(rows.cheap.calls).toBe(1);
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('lets the request choose another leader, who then writes the combined answer', async () => {
    const rows = trio();
    const events = parseEvents(await (await handlerFor(rows)(post({ ...HELLO, leader: 'cheap-model' }))).text());
    expect(events[0]).toMatchObject({ type: 'models', leader: 'cheap-model' });
    expect(textOf(events, 'cheap-model', 'combined')).toBe('cheap done');
    expect(textOf(events, 'dear-model', 'combined')).toBe('');
    expect(rows.cheap.calls).toBe(2);
    expect(rows.dear.calls).toBe(1);
  });

  it('shows a refused model its refusal while the others answer', async () => {
    const rows = trio();
    const gate = countingGate(new Set(['mid-model']));
    const events = parseEvents(await (await handlerFor(rows, { gate, combine: false })(post())).text());
    expect(events).toContainEqual({ type: 'error', model: 'mid-model', part: 'answer', code: 'daily_limit' });
    expect(textOf(events, 'cheap-model')).toBe('cheap done');
    expect(textOf(events, 'dear-model')).toBe('dear done');
    expect(rows.mid.calls).toBe(0);
  });

  it('asks the gate once per model and charges each model that answered', async () => {
    const rows = trio();
    const gate = countingGate();
    const events = parseEvents(await (await handlerFor(rows, { gate, combine: false })(post())).text());
    expect(gate.before.map((context) => context.model).sort()).toEqual(['cheap-model', 'dear-model', 'mid-model']);
    expect(gate.after.map((context) => context.model).sort()).toEqual(['cheap-model', 'dear-model', 'mid-model']);
    const credits = events.flatMap((event) => (event.type === 'usage' ? [[event.model, event.credits]] : []));
    expect(credits).toHaveLength(3);
    expect(credits.every(([, value]) => value === 3)).toBe(true);
  });

  it('charges the combined answer to the leader as one more call', async () => {
    const gate = countingGate();
    await (await handlerFor(trio(), { gate })(post())).text();
    expect(gate.before.map((context) => context.model).sort()).toEqual(['cheap-model', 'dear-model', 'dear-model', 'mid-model']);
  });

  it('stops every model when the reader goes away', async () => {
    const slow: FakeScript = { kind: 'text', chunks: ['a', 'b', 'c', 'd', 'e', 'f'], delayMs: 40 };
    const rows = trio({ cheap: slow, mid: slow, dear: slow });
    const controller = new AbortController();
    const response = await handlerFor(rows)(post(HELLO, controller.signal));
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let seen = '';
    while (!seen.includes('"type":"text"')) seen += decoder.decode((await reader.read()).value);
    controller.abort();
    await reader.cancel();
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect([rows.cheap.aborted, rows.mid.aborted, rows.dear.aborted]).toEqual([true, true, true]);
    expect(rows.cheap.sentChunks + rows.mid.sentChunks + rows.dear.sentChunks).toBeLessThan(18);
  });

  it('never puts a key value in any event', async () => {
    const rows = trio({ mid: { kind: 'fail', status: 500, message: `boom ${PLANTED_B}` } });
    const gate = countingGate(new Set(['cheap-model']));
    const text = await (await handlerFor(rows, { gate })(post())).text();
    expect(text).toContain('"type":"done"');
    for (const planted of [PLANTED_A, PLANTED_B, PLANTED_C]) expect(text).not.toContain(planted);
    expect(rows.dear.keysSeen).toContain(PLANTED_A);
  });

  it('runs only the models the request names', async () => {
    const rows = trio();
    const events = parseEvents(await (await handlerFor(rows)(post({ ...HELLO, models: ['mid-model'], combine: false }))).text());
    expect(events[0]).toMatchObject({ type: 'models', leader: 'mid-model' });
    expect([rows.cheap.calls, rows.mid.calls, rows.dear.calls]).toEqual([0, 1, 0]);
  });
});
