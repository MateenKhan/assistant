import { describe, expect, it } from 'vitest';
import type { ChatEvent, ChatSource } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createConversationStore } from './conversation-store';

function queued(replies: ChatEvent[][], sent: ChatMessage[][]): ChatTransport {
  return {
    async *send(messages: ChatMessage[]) {
      sent.push(messages);
      for (const event of replies.shift() ?? [{ type: 'done' }]) yield event;
    },
  };
}

const SOURCES: ChatSource[] = [
  { id: 'shelves', title: 'Adding a shelf', link: 'https://example.com/shelves', kind: 'help' },
  { id: 'toolbar', title: 'The toolbar', kind: 'page' },
];

describe('conversation store sources and notices', () => {
  it('attaches sources to the answer being streamed and keeps them once done', async () => {
    const sent: ChatMessage[][] = [];
    const store = createConversationStore(
      queued([[{ type: 'sources', sources: SOURCES }, { type: 'text', delta: 'Press the shelf button.' }, { type: 'done' }]], sent),
    );
    await store.getState().send({ text: 'where is the shelf button' });
    const answer = store.getState().messages.at(-1);
    expect(answer?.role).toBe('assistant');
    expect(answer?.content).toBe('Press the shelf button.');
    expect(answer?.sources).toEqual(SOURCES);
    expect(answer?.notice).toBeUndefined();
  });

  it('keeps a notice in history as the reply, with its suggestions and the sources after it', async () => {
    const sent: ChatMessage[][] = [];
    const suggestions = ['where is the shelf button', 'how do I add a door', 'how do I change the width'];
    const store = createConversationStore(
      queued(
        [[{ type: 'notice', reason: 'off_topic', text: 'I can only help with this app.', suggestions }, { type: 'sources', sources: SOURCES }, { type: 'done' }]],
        sent,
      ),
    );
    await store.getState().send({ text: 'what is the weather' });
    const state = store.getState();
    expect(state.status).toBe('idle');
    expect(state.streaming).toBeNull();
    expect(state.messages).toHaveLength(2);
    const reply = state.messages[1];
    expect(reply?.content).toBe('I can only help with this app.');
    expect(reply?.notice).toEqual({ reason: 'off_topic', text: 'I can only help with this app.', suggestions });
    expect(reply?.sources).toEqual(SOURCES);
  });

  it('never sends a notice turn or the question it answered back to the model, and sends no sources', async () => {
    const sent: ChatMessage[][] = [];
    const store = createConversationStore(
      queued(
        [
          [{ type: 'sources', sources: SOURCES }, { type: 'text', delta: 'Press the shelf button.' }, { type: 'done' }],
          [{ type: 'notice', reason: 'not_found', text: 'Nothing in the help matches that.' }, { type: 'done' }],
          [{ type: 'text', delta: 'Drag the edge.' }, { type: 'done' }],
        ],
        sent,
      ),
    );
    await store.getState().send({ text: 'where is the shelf button' });
    await store.getState().send({ text: 'zzqq' });
    await store.getState().send({ text: 'how do I change the width' });
    expect(store.getState().messages.map((message) => message.content)).toEqual([
      'where is the shelf button',
      'Press the shelf button.',
      'zzqq',
      'Nothing in the help matches that.',
      'how do I change the width',
      'Drag the edge.',
    ]);
    expect(sent[2]).toEqual([
      { role: 'user', content: 'where is the shelf button' },
      { role: 'assistant', content: 'Press the shelf button.' },
      { role: 'user', content: 'how do I change the width' },
    ]);
  });
});
