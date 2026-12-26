import { describe, expect, it } from 'vitest';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createConversationStore, type ConversationStep, type SentFile } from './conversation-store';

const PICTURE: SentFile = { name: 'kitchen.png', size: 3, type: 'image/png', file: new Blob(['abc'], { type: 'image/png' }) };
const VIDEO: SentFile = { name: 'walk.mp4', size: 4, type: 'video/mp4', showOnly: true, file: new Blob(['film'], { type: 'video/mp4' }) };

function setUp() {
  const sent: ChatMessage[][] = [];
  const steps: ConversationStep[] = [];
  const transport: ChatTransport = {
    async *send(messages) {
      sent.push(messages);
      yield { type: 'text', delta: 'A tiled wall.' };
      yield { type: 'done' };
    },
  };
  return { sent, steps, store: createConversationStore(transport, { observe: (step) => steps.push(step) }) };
}

describe('files of a question', () => {
  it('reach the AI also when the person writes no words', async () => {
    const { sent, store } = setUp();
    await store.getState().send({ text: '', files: [PICTURE] });
    expect(sent).toEqual([[{ role: 'user', content: '', files: [{ name: 'kitchen.png', type: 'image/png', size: 3, data: 'YWJj' }] }]]);
    await store.getState().send({ text: 'And the floor?' });
    expect(sent[1]?.map(({ role, content }) => [role, content])).toEqual([['user', 'kitchen.png'], ['assistant', 'A tiled wall.'], ['user', 'And the floor?']]);
  });

  it('never send a video that only shows: only the words and the pictures go', async () => {
    const { sent, store } = setUp();
    await store.getState().send({ text: 'Which wall?', files: [VIDEO, PICTURE] });
    expect(sent[0]?.[0]?.files?.map((file) => file.name)).toEqual(['kitchen.png']);
    expect(store.getState().messages[0]?.files?.map((file) => file.name)).toEqual(['walk.mp4', 'kitchen.png']);
    await store.getState().send({ text: 'Again', files: [VIDEO] });
    expect(sent[1]?.at(-1)).toEqual({ role: 'user', content: 'Again' });
  });

  it('show a video sent alone in the chat, with no call to the AI', async () => {
    const { sent, steps, store } = setUp();
    await store.getState().send({ text: ' ', files: [VIDEO] });
    expect(sent).toEqual([]);
    expect(store.getState()).toMatchObject({ status: 'idle', streaming: null, problem: null });
    expect(store.getState().messages.map((message) => [message.role, message.files?.[0]?.name])).toEqual([['user', 'walk.mp4']]);
    expect(steps.map((step) => [step.kind, step.kind === 'settled' && step.withoutModel])).toEqual([['asked', false], ['settled', true]]);
    await store.getState().send({ text: 'Is it wide?' });
    expect(sent[0]).toEqual([{ role: 'user', content: 'Is it wide?' }]);
  });
});
