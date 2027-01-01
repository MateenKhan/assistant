import { afterEach, expect, it, vi } from 'vitest';
import { createChatsStore } from './chats-store';
import { connectChatSync, subscribeChatBatches, type ChatBatch, type ChatSyncOptions } from './chat-sync';

const cleanups: (() => void)[] = [];
afterEach(() => { for (const end of cleanups.splice(0)) end(); });

async function start(settings: Partial<ChatSyncOptions> = {}) {
  const chats = createChatsStore({ async *send() {
    yield { type: 'text', delta: 'all' };
    yield { type: 'text', delta: ' done' };
    yield { type: 'done' };
  } }, { backend: 'memory' });
  await vi.waitFor(() => expect(chats.getState().ready).toBe(true));
  const batches: ChatBatch[] = [];
  const end = connectChatSync(chats, { enabled: true, delayMs: 5, send: async batch => { batches.push(batch); }, ...settings });
  cleanups.push(end, chats.getState().close);
  return { chats, batches, end, chat: chats.getState().active!.getState() };
}

it('batches the question and final reply without drafts or streaming fragments', async () => {
  const { chat, chats, batches } = await start();
  chats.getState().setDraft(chats.getState().activeId!, 'private');
  await chat.send({ text: 'question' });
  await vi.waitFor(() => expect(batches).toHaveLength(1));
  expect(batches[0]?.messages.map(m => m.text)).toEqual(['question', 'all done']);
});

it('hands off filtered changes before teardown without waiting on a delivery timer', async () => {
  const { chat, chats } = await start({ enabled: false });
  const outbox: ChatBatch[] = [];
  const release = subscribeChatBatches(chats, {
    enabled: true, roles: ['user'], files: 'names', includeText: false,
    enqueue(batch) { outbox.push(batch); },
  });
  const send = chat.send({ text: 'hello', files: [{ name: 'file', size: 1, file: new Blob(['x']) }] });
  release();
  await send;
  expect(outbox).toHaveLength(1);
  expect(outbox[0]?.chatId).toBe(chats.getState().activeId);
  expect(outbox[0]?.messages[0]?.text).toBe('');
  expect(outbox[0]?.messages[0]?.files).toEqual([{ name: 'file', size: 1 }]);
  await chat.send({ text: 'after teardown' });
  expect(outbox).toHaveLength(1);
});

it('can disable all uploads', async () => {
  const { chat, batches } = await start({ enabled: false });
  await chat.send({ text: 'private' });
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(batches).toEqual([]);
});

it('filters by role and excludes file bodies and text when configured', async () => {
  const { chat, batches } = await start({ roles: ['user'], files: 'names', includeText: false });
  await chat.send({ text: 'private', files: [{ name: 'note', size: 2, file: new Blob(['hi']) }] });
  await vi.waitFor(() => expect(batches).toHaveLength(1));
  expect(batches[0]?.messages).toMatchObject([{ text: '', files: [{ name: 'note', size: 2 }] }]);
  expect(batches[0]?.messages[0]?.files[0]).not.toHaveProperty('blob');
});

it('keeps original files, respects batch size and associates the correct chat', async () => {
  const { chat, batches, chats } = await start({ files: 'originals', batchSize: 1 });
  const chatId = chats.getState().activeId;
  const file = new Blob(['hi']);
  await chat.send({ text: 'file', files: [{ name: 'note', size: 2, file }] });
  chats.getState().newChat();
  await vi.waitFor(() => expect(batches).toHaveLength(2));
  expect(batches[0]?.messages[0]?.files[0]?.blob).toBe(file);
  expect(batches.every(batch => batch.chatId === chatId && batch.messages.length === 1)).toBe(true);
});

it('retries the same IDs after failure without blocking and cancels on teardown', async () => {
  const send = vi.fn(async (_batch: ChatBatch, _signal: AbortSignal) => {
    if (send.mock.calls.length === 1) throw new Error('offline');
  });
  const { chat, end } = await start({ send });
  await chat.send({ text: 'hello' });
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2), { timeout: 2500 });
  expect(send.mock.calls[0]?.[0]).toEqual(send.mock.calls[1]?.[0]);
  end();
  expect(send.mock.calls[1]?.[1].aborted).toBe(true);
});

it('saves readable local card labels without action arguments', async () => {
  const chats = createChatsStore({ async *send() { throw new Error('unexpected AI call'); } }, {
    backend: 'memory',
    parseWithoutAI: () => ({
      understoodWithoutAI: true, assumptions: [], openQuestions: [],
      changes: [{ action: 'add', id: 'one', label: 'Review the addition', args: { hidden: 'private-value' } }],
    }),
  });
  await vi.waitFor(() => expect(chats.getState().ready).toBe(true));
  const batches: ChatBatch[] = [];
  cleanups.push(connectChatSync(chats, { enabled: true, delayMs: 5, send: async batch => { batches.push(batch); } }), chats.getState().close);
  await chats.getState().active!.getState().send({ text: 'add item' });
  await vi.waitFor(() => expect(batches[0]?.messages[1]?.text).toBe('Review the addition'));
  expect(JSON.stringify(batches)).not.toContain('private-value');
});
