import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import type { AnswerCard } from '../../card-data/answer-card';
import { createBrowserModels } from './browser-models';
import type { ChatEvent } from './chat-transport';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport, type StreamRequest } from './own-key-transport';

const HINGE: AnswerCard = { id: 'door-hinge', title: 'Soft close hinge', price: { amount: 180, currency: 'INR' } };

async function ask(makeCards: true | undefined): Promise<{ events: ChatEvent[]; request: StreamRequest }> {
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'cards' });
  await vault.setKey('anthropic', 'planted-stream-value-P2vN');
  let request!: StreamRequest;
  const transport = createOwnKeyTransport(createBrowserModels(vault), {
    ...(makeCards ? { makeCards } : {}),
    ground: async () => ({ kind: 'answer', sources: [{ id: 'door-hinge', title: 'Hinge', kind: 'guide', link: '/hinge' }], answerCards: [HINGE], system: 'Pages', maxOutputTokens: 90 }),
    async *run(given) {
      request = given;
      yield { type: 'text', delta: 'Use a soft one.' };
      yield { type: 'tool', name: 'show_cards', input: { cards: [{ page: 'door-hinge', title: 'x', text: 'No noise.' }] } };
      yield { type: 'usage', inputTokens: 1, outputTokens: 2 };
    },
  });
  const events: ChatEvent[] = [];
  for await (const event of transport.send([{ role: 'user', content: 'hinge?' }], { provider: 'anthropic' })) events.push(event);
  return { events, request };
}

it('the AI makes cards with the key of the person as well', async () => {
  const { events, request } = await ask(true);
  expect(request.tools?.map((tool) => tool.name)).toEqual(['show_cards']);
  expect(request.system).toContain('show_cards');
  expect(events.filter((event) => event.type === 'cards').at(-1)).toEqual({ type: 'cards', cards: [{ ...HINGE, link: '/hinge', text: 'No noise.' }] });
  expect(events.map((event) => event.type)).toEqual(['sources', 'cards', 'model', 'text', 'cards', 'usage', 'done']);
});

it('and makes none when the app did not switch it on', async () => {
  const { events, request } = await ask(undefined);
  expect(request.tools).toBeUndefined();
  expect(request.system).toBe('Pages');
  expect(events.filter((event) => event.type === 'cards')).toHaveLength(1);
});

it.each(['anthropic', 'openai', 'google', 'deepseek'] as const)('the request to %s holds the tool for cards, and a picture where the provider takes one', async (provider) => {
  const bodies: string[] = [];
  const fetch = (async (_url: unknown, init: { body: string }) => {
    bodies.push(init.body);
    return new Response('{}', { status: 400, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof globalThis.fetch;
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: provider });
  await vault.setKey(provider, 'planted-stream-value-P2vN');
  const transport = createOwnKeyTransport(createBrowserModels(vault, { fetch }), { makeCards: true });
  const picture = { name: 'a.png', type: 'image/png', size: 3, data: 'YWJj' };
  for await (const _ of transport.send([{ role: 'user', content: 'hinge?', files: [picture] }], { provider }));
  expect(bodies).toHaveLength(1);
  expect(bodies[0]).toContain('show_cards');
  expect(bodies[0]).toContain('hinge?');
  expect(bodies[0]!.includes('YWJj')).toBe(provider !== 'deepseek');
});
