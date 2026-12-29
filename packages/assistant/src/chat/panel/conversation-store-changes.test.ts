import { describe, expect, it } from 'vitest';
import type { Proposal } from '../../actions/action-types';
import type { ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createConversationStore } from './conversation-store';

const WIDER: Proposal = {
  changes: [{ id: 'w1', action: 'set_width', args: { width: 2400 }, label: 'Width to 2400 mm' }],
  assumptions: [],
  openQuestions: [],
  understoodWithoutAI: false,
};

function scripted(events: readonly ChatEvent[], calls: ChatMessage[][] = []): ChatTransport {
  return {
    async *send(messages: ChatMessage[]) {
      calls.push(messages);
      for (const event of events) yield event;
    },
  };
}

describe('conversation store with changes', () => {
  it('reconsiders a downvoted local proposal through AI without replacing it or leaking later turns', async () => {
    const calls: ChatMessage[][] = [];
    const store = createConversationStore(scripted([{ type: 'text', delta: 'Which size?' }, { type: 'done' }], calls), {
      parseWithoutAI: () => WIDER,
    });
    const { send, rate } = store.getState();
    await send({ text: 'make it wider' });
    const id = store.getState().messages[1]!.id;
    await send({ text: 'later turn' });
    const retry = { retryFeedbackFor: id, text: 'Try again with AI' };
    rate(id, true);
    await send(retry);
    expect(calls).toHaveLength(0);
    rate(id, false);
    await Promise.all([send(retry), send(retry)]);
    rate(id, false, 'Wrong value');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toHaveLength(1);
    expect(calls[0]![0]!.content).toContain('make it wider');
    expect(calls[0]![0]!.content).toContain('Width to 2400 mm');
    expect(store.getState().messages[1]).toMatchObject({ id, helpful: false, helpfulNote: 'Wrong value' });
    expect(store.getState().messages[2]?.content).toBe('later turn');
    expect(store.getState().messages.at(-1)?.content).toBe('Which size?');
    rate(id, null);
    expect(store.getState().messages[1]?.helpfulNote).toBeUndefined();
  });

  it('files the text, then a changes message for a proposal event', async () => {
    const store = createConversationStore(
      scripted([{ type: 'text', delta: 'Making it wider.' }, { type: 'proposal', proposal: WIDER }, { type: 'done' }]),
    );
    await store.getState().send({ text: 'make it wider' });
    const messages = store.getState().messages;
    expect(messages.map((message) => message.role)).toEqual(['user', 'assistant', 'assistant']);
    expect(messages[1]?.content).toBe('Making it wider.');
    expect(messages[2]?.proposal).toEqual(WIDER);
    expect(store.getState().status).toBe('idle');
  });

  it('files a refused event as plain words', async () => {
    const store = createConversationStore(scripted([{ type: 'refused', refusals: ['"gold" is not an action this app offers'] }, { type: 'done' }]));
    await store.getState().send({ text: 'paint it gold' });
    const last = store.getState().messages.at(-1);
    expect(last?.refusals).toEqual(['"gold" is not an action this app offers']);
    expect(last?.content).toBe('"gold" is not an action this app offers');
  });

  it('keeps the changes message out of what is sent next', async () => {
    const calls: ChatMessage[][] = [];
    const store = createConversationStore(scripted([{ type: 'proposal', proposal: WIDER }, { type: 'done' }], calls));
    await store.getState().send({ text: 'make it wider' });
    await store.getState().send({ text: 'thanks' });
    expect(calls[1]).toEqual([
      { role: 'user', content: 'make it wider' },
      { role: 'user', content: 'thanks' },
    ]);
  });

  it('the fast path adds a proposal understood without AI and never calls the transport', async () => {
    const calls: ChatMessage[][] = [];
    const store = createConversationStore(scripted([{ type: 'done' }], calls), {
      parseWithoutAI: (text) => (text === 'make it wider' ? WIDER : null),
    });
    await store.getState().send({ text: 'make it wider' });
    expect(calls).toHaveLength(0);
    const messages = store.getState().messages;
    expect(messages.map((message) => message.role)).toEqual(['user', 'assistant']);
    expect(messages[1]?.proposal).toEqual({ ...WIDER, understoodWithoutAI: true });
    await store.getState().send({ text: 'something else' });
    expect(calls).toHaveLength(1);
  });
});
