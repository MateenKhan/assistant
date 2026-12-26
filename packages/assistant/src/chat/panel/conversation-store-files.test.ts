import { describe, expect, it } from 'vitest';
import type { Proposal } from '../../actions/action-types';
import type { ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createConversationStore } from './conversation-store';

const WIDER: Proposal = {
  changes: [{ id: 'w1', action: 'set_width', args: { width: 2400 }, label: 'Width to 2400 mm' }],
  assumptions: [],
  openQuestions: ['How high?'],
  understoodWithoutAI: false,
};

type Call = { messages: ChatMessage[] };

function transportWith(reads: ChatTransport['reads'], events: readonly ChatEvent[] = [{ type: 'text', delta: 'Ok' }, { type: 'done' }]) {
  const calls: Call[] = [];
  const transport: ChatTransport = {
    ...(reads ? { reads } : {}),
    async *send(messages) {
      calls.push({ messages });
      yield* events;
    },
  };
  return { calls, transport };
}

const photo = () => {
  const file = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
  return { name: 'room.png', size: 3, type: 'image/png', file };
};

describe('conversation store with files', () => {
  it('hands the file itself to a transport that reads files, also of the earlier questions', async () => {
    const { calls, transport } = transportWith({ blobs: true });
    const store = createConversationStore(transport);
    const file = photo();
    await store.getState().send({ text: 'What is this?', files: [file] });
    await store.getState().send({ text: 'And the door?' });
    const sent = { name: 'room.png', type: 'image/png', size: 3, data: '', blob: file.file };
    expect(calls[0]?.messages).toEqual([{ role: 'user', content: 'What is this?', files: [sent] }]);
    expect(calls[1]?.messages[0]).toEqual({ role: 'user', content: 'What is this?', files: [sent] });
  });

  it('sends a file without words to a transport that reads files', async () => {
    const { calls, transport } = transportWith({ blobs: true });
    await createConversationStore(transport).getState().send({ text: '', files: [photo()] });
    expect(calls[0]?.messages).toHaveLength(1);
  });

  it('keeps sending base64 of the last question only to any other transport', async () => {
    const { calls, transport } = transportWith(undefined);
    const store = createConversationStore(transport);
    await store.getState().send({ text: 'What is this?', files: [photo()] });
    await store.getState().send({ text: 'And the door?' });
    expect(calls[0]?.messages[0]?.files).toEqual([{ name: 'room.png', type: 'image/png', size: 3, data: 'AQID' }]);
    expect(calls[1]?.messages[0]).toEqual({ role: 'user', content: 'What is this?' });
  });

  it('tells a transport that reads changes what was proposed', async () => {
    const { calls, transport } = transportWith({ changes: true }, [{ type: 'proposal', proposal: WIDER }, { type: 'done' }]);
    const store = createConversationStore(transport);
    await store.getState().send({ text: 'make it wider' });
    await store.getState().send({ text: '9 ft' });
    expect(calls[1]?.messages[1]).toEqual({ role: 'assistant', content: 'How high?', changes: [{ action: 'set_width', args: { width: 2400 } }] });
  });
});
