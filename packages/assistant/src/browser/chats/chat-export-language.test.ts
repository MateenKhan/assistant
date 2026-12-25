import { describe, expect, it } from 'vitest';
import hindi from '../../chat-language/languages/hi.json';
import { chatWords } from '../../chat-language/chat-language';
import type { ChatTransport } from '../keys/chat-transport';
import { createChatsStore } from './chats-store';

const transport: ChatTransport = {
  async *send() {
    yield { type: 'sources', sources: [{ id: 's', title: 'σ', link: '/s', kind: 'page' }] };
    yield { type: 'text', delta: 'όλα' };
    yield { type: 'usage', inputTokens: 1200, outputTokens: 9 };
    yield { type: 'done' };
  },
};

async function exported(languages?: Parameters<typeof chatWords>[0]): Promise<{ name: string; text: string }> {
  const store = createChatsStore(transport, { backend: 'memory', ...(languages ? { languages } : {}) });
  const id = store.getState().newChat();
  const name = store.getState().chats.find((chat) => chat.id === id)?.name ?? '';
  await store.getState().active?.getState().send({ text: 'ερώτηση' });
  const file = await store.getState().exportChat(id, 'md');
  return { name, text: file?.text ?? '' };
}

describe('a chat exported in the language of the app', () => {
  it('has the words of the English file when no language is given', async () => {
    const { name, text } = await exported();
    expect(name).toBe('New chat');
    expect(text).toContain('## You · ');
    expect(text).toContain('Sources:');
    expect(text).toContain('Tokens: in 1200 (from cache 0, to cache 0), out 9');
  });

  it('has no English word of its own in another language', async () => {
    const { name, text } = await exported([hindi]);
    expect(name).toBe('नई चैट');
    expect(text).toContain('## आप · ');
    expect(text).toContain('स्रोत:');
    expect(text).toContain('टोकन: अंदर 1200');
    expect(text.replace(/UTC|T\b|\(\/s\)/g, '').match(/[A-Za-z]{2,}/g)).toBeNull();
  });
});
