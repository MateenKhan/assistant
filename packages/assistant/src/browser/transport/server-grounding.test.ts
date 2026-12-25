import { describe, expect, it, vi } from 'vitest';
import { createServerGrounding } from './server-grounding';

const MESSAGES = [{ role: 'user' as const, content: 'add a shelf' }];
const ANSWER = { kind: 'answer', sources: [{ id: 's', title: 'Add a shelf', kind: 'faq' }], system: 'ENTRIES', maxOutputTokens: 600 };

function replying(status: number, body: unknown) {
  return vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
  );
}

describe('server grounding', () => {
  it('posts the messages with cookies and gives the parsed answer', async () => {
    const fetch = replying(200, ANSWER);
    const ground = createServerGrounding({ url: '/api/assistant/ground', fetch, headers: { 'x-app': '1' } });
    expect(await ground(MESSAGES)).toEqual(ANSWER);
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('include');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ messages: MESSAGES });
    expect((init?.headers as Record<string, string>)['x-app']).toBe('1');
  });

  it('keeps the cards of an answer and drops a malformed card list', async () => {
    const cards = [{ id: 's', title: 'Add a shelf', kind: 'faq', text: 'Press plus.', steps: { desktop: ['a'], phone: ['b'] } }];
    expect(await createServerGrounding({ url: '/g', fetch: replying(200, { ...ANSWER, cards }) })(MESSAGES)).toEqual({ ...ANSWER, cards });
    const broken = await createServerGrounding({ url: '/g', fetch: replying(200, { ...ANSWER, cards: [{ id: 's' }] }) })(MESSAGES);
    expect(broken).toEqual(ANSWER);
  });

  it('keeps the drawn cards the app sends and drops the broken ones', async () => {
    const good = { id: 'shelf', title: 'Add a shelf' };
    const reply = { ...ANSWER, answerCards: [good, { id: 'broken' }] };
    expect(await createServerGrounding({ url: '/g', fetch: replying(200, reply) })(MESSAGES)).toEqual({ ...ANSWER, answerCards: [good] });
    expect(await createServerGrounding({ url: '/g', fetch: replying(200, { ...ANSWER, answerCards: 'x' }) })(MESSAGES)).toEqual(ANSWER);
  });

  it('keeps only notice and sources events from a notice', async () => {
    const notice = { type: 'notice', reason: 'off_topic', text: 'Only Zelva.' };
    const fetch = replying(200, { kind: 'notice', events: [notice, { type: 'proposal' }, { type: 'done' }] });
    expect(await createServerGrounding({ url: '/g', fetch })(MESSAGES)).toEqual({ kind: 'notice', events: [notice] });
  });

  it.each([
    [429, { code: 'burst' }, 'burst'],
    [401, { code: 'not_signed_in' }, 'not_signed_in'],
    [403, { code: 'chat_disabled' }, 'chat_disabled'],
    [500, { code: 'internal' }, 'grounding_unavailable'],
    [200, 'not json', 'grounding_unavailable'],
    [200, { kind: 'answer', sources: [], system: '' }, 'grounding_unavailable'],
  ])('maps status %i to %s', async (status, body, code) => {
    expect(await createServerGrounding({ url: '/g', fetch: replying(status, body) })(MESSAGES)).toEqual({ kind: 'error', code });
  });

  it('maps a network failure to grounding_unavailable', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await createServerGrounding({ url: '/g', fetch })(MESSAGES)).toEqual({ kind: 'error', code: 'grounding_unavailable' });
  });
});
