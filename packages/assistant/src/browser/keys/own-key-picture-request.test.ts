import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { Ground } from '../transport/server-grounding';
import { createBrowserModels } from './browser-models';
import type { ChatMessage } from './chat-transport';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport } from './own-key-transport';

const KEY = 'planted-stream-value-P2vN';
const PICTURE = { name: 'kitchen.png', type: 'image/png', size: 3, data: 'YWJj' };

async function ask(messages: ChatMessage[], ground?: Ground): Promise<{ messages: { role: string; content: unknown }[] }> {
  const bodies: string[] = [];
  const fetch = vi.fn(async (_url: unknown, init: { body: string }) => {
    bodies.push(init.body);
    return new Response(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'busy' } }), { status: 529, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof globalThis.fetch;
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'files' });
  await vault.setKey('anthropic', KEY);
  const transport = createOwnKeyTransport(createBrowserModels(vault, { fetch }), ground ? { ground } : {});
  for await (const _ of transport.send(messages, { provider: 'anthropic' }));
  return JSON.parse(bodies[0]!);
}

describe('a picture with the key of the person', () => {
  it('goes to the provider behind the words', async () => {
    const body = await ask([{ role: 'user', content: 'Which wall?', files: [PICTURE] }]);
    expect(body.messages[0]?.content).toMatchObject([{ type: 'text', text: 'Which wall?' }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'YWJj' } }]);
  });

  it('goes alone when there are no words', async () => {
    const body = await ask([{ role: 'user', content: '', files: [PICTURE] }]);
    expect(body.messages[0]?.content).toMatchObject([{ type: 'image' }]);
  });

  it('is not sent to the server that only finds the pages', async () => {
    const ground = vi.fn<Ground>(async () => ({ kind: 'answer', sources: [], system: 'Pages', maxOutputTokens: 50 }));
    await ask([{ role: 'user', content: 'Which wall?', files: [PICTURE] }], ground);
    expect(ground.mock.calls[0]?.[0]).toEqual([{ role: 'user', content: 'Which wall?' }]);
  });
});
