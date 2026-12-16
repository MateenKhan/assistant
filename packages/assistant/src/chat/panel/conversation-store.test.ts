import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport, SendOptions } from '../../browser/keys/chat-transport';
import { createConversationStore } from './conversation-store';

type Gate = { open: () => void; wait: Promise<void> };

function gate(): Gate {
  let open = (): void => undefined;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, wait };
}

function scripted(events: readonly ChatEvent[], pause?: Gate, seen: { signal?: AbortSignal; sent?: ChatMessage[] } = {}): ChatTransport {
  return {
    async *send(messages: ChatMessage[], options?: SendOptions) {
      seen.signal = options?.signal;
      seen.sent = messages;
      for (const [index, event] of events.entries()) {
        if (pause && index === 1) await pause.wait;
        if (options?.signal?.aborted) return;
        yield event;
      }
    },
  };
}

describe('conversation store', () => {
  it('appends text deltas to the streaming message only, then files it once done', async () => {
    const pause = gate();
    const store = createConversationStore(
      scripted([{ type: 'text', delta: 'Hel' }, { type: 'text', delta: 'lo' }, { type: 'done' }], pause),
    );
    const sent = store.getState().send({ text: 'hi' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const during = store.getState();
    expect(during.status).toBe('streaming');
    expect(during.streaming?.content).toBe('Hel');
    expect(during.messages.map((message) => message.content)).toEqual(['hi']);
    pause.open();
    await sent;
    const after = store.getState();
    expect(after.streaming).toBeNull();
    expect(after.status).toBe('idle');
    expect(after.messages.map((message) => [message.role, message.content])).toEqual([
      ['user', 'hi'],
      ['assistant', 'Hello'],
    ]);
  });

  it('stop aborts the transport and keeps the partial answer', async () => {
    const pause = gate();
    const seen: { signal?: AbortSignal } = {};
    const store = createConversationStore(scripted([{ type: 'text', delta: 'Part' }, { type: 'text', delta: 'ial' }], pause, seen));
    const sent = store.getState().send({ text: 'hi' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    store.getState().stop();
    expect(seen.signal?.aborted).toBe(true);
    pause.open();
    await sent;
    expect(store.getState().status).toBe('idle');
    expect(store.getState().messages.at(-1)?.content).toBe('Part');
  });

  it('a limit error becomes a refused state with the reset time, and retry sends the last question again', async () => {
    const resetsAt = '2026-12-17T00:00:00.000Z';
    const seen: { sent?: ChatMessage[] } = {};
    const store = createConversationStore(scripted([{ type: 'error', code: 'daily_limit', resetsAt }], undefined, seen));
    await store.getState().send({ text: 'hi' });
    expect(store.getState().status).toBe('refused');
    expect(store.getState().problem).toEqual({ code: 'daily_limit', resetsAt });
    await store.getState().retryLast();
    expect(seen.sent).toEqual([{ role: 'user', content: 'hi' }]);
    store.getState().clear();
    expect(store.getState().messages).toEqual([]);
  });
});
