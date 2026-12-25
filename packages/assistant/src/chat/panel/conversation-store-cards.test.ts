import { describe, expect, it } from 'vitest';
import type { AnswerCard } from '../../card-data/answer-card';
import type { ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createConversationStore } from './conversation-store';

const CARDS: AnswerCard[] = [{ id: 'shelf', title: 'Add a shelf' }];

function queued(replies: ChatEvent[][], sent: ChatMessage[][] = []): ChatTransport {
  return {
    async *send(messages: ChatMessage[]) {
      sent.push(messages);
      for (const event of replies.shift() ?? [{ type: 'done' }]) yield event;
    },
  };
}

describe('conversation store cards', () => {
  it('keeps the cards on the answer they came with', async () => {
    const store = createConversationStore(queued([[{ type: 'cards', cards: CARDS }, { type: 'text', delta: 'Like this.' }, { type: 'done' }]]));
    await store.getState().send({ text: 'how do I add a shelf' });
    expect(store.getState().messages.at(-1)).toMatchObject({ role: 'assistant', content: 'Like this.', cards: CARDS });
  });

  it('keeps cards that came before a failure, so the person still gets help', async () => {
    const store = createConversationStore(queued([[{ type: 'cards', cards: CARDS }, { type: 'error', code: 'cards_only' }]]));
    await store.getState().send({ text: 'how do I add a shelf' });
    expect(store.getState().messages).toHaveLength(2);
    expect(store.getState().messages.at(-1)?.cards).toEqual(CARDS);
  });

  it('never sends a card to the model with the next question', async () => {
    const sent: ChatMessage[][] = [];
    const store = createConversationStore(queued([[{ type: 'cards', cards: CARDS }, { type: 'text', delta: 'Like this.' }, { type: 'done' }]], sent));
    await store.getState().send({ text: 'how do I add a shelf' });
    await store.getState().send({ text: 'and a door' });
    expect(sent[1]).toEqual([
      { role: 'user', content: 'how do I add a shelf' },
      { role: 'assistant', content: 'Like this.' },
      { role: 'user', content: 'and a door' },
    ]);
  });

  it('adds nothing for an empty or broken list', async () => {
    const store = createConversationStore(
      queued([[{ type: 'cards', cards: [] }, { type: 'cards', cards: 'x' } as unknown as ChatEvent, { type: 'text', delta: 'Yes.' }, { type: 'done' }]]),
    );
    await store.getState().send({ text: 'hello' });
    expect(store.getState().messages.at(-1)).not.toHaveProperty('cards');
  });
});
