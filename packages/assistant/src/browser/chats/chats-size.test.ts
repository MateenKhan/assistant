import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import type { ChatTransport } from '../keys/chat-transport';
import type { ChatBackend, ChatChange } from './chat-backend';
import { createChatsStore } from './chats-store';
import { createIdbBackend } from './idb-backend';

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
const LIST_MS = 500;
const OPEN_MS = 1000;
const SEND_MS = 500;
const SEARCH_MS = 1500;

const transport: ChatTransport = {
  async *send() {
    yield { type: 'text', delta: 'ok' };
    yield { type: 'done' };
  },
};

it('lists 1,000 chats without their messages, opens a 2,000 message chat in time, and writes only the changed messages', async () => {
  const name = 'chats-size';
  const filler = createChatsStore(transport, { databaseName: name });
  await wait();
  const big = Array.from({ length: 2000 }, (_unused, at) => ({
    id: `b${at}`,
    role: at % 2 ? 'assistant' : 'user',
    content: `message number ${at} with some words about cupboards and doors ${'x'.repeat(200)}`,
  }));
  expect(await filler.getState().importChats(JSON.stringify(big))).toEqual({ added: 1, problems: [] });
  for (let at = 0; at < 999; at += 1) {
    await filler.getState().importChats(JSON.stringify([{ role: 'user', content: `small chat ${at} about tiles` }, { role: 'assistant', content: 'fine' }]));
  }
  filler.getState().close();

  const reads: string[] = [];
  const writes: ChatChange[] = [];
  const inner = createIdbBackend({ name });
  const backend: ChatBackend = {
    ...inner,
    read: (id) => (reads.push(id), inner.read(id)),
    write: (id, change) => (writes.push(change), inner.write(id, change)),
  };
  let started = Date.now();
  const store = createChatsStore(transport, { backend });
  while (!store.getState().ready) await wait(1);
  expect(Date.now() - started).toBeLessThan(LIST_MS);
  expect(store.getState().chats.filter((chat) => chat.messageCount > 0)).toHaveLength(1000);
  expect(reads).toEqual([]);

  const bigId = store.getState().chats.find((chat) => chat.messageCount === 2000)!.id;
  started = Date.now();
  await store.getState().open(bigId);
  expect(Date.now() - started).toBeLessThan(OPEN_MS);
  expect(store.getState().active!.getState().messages).toHaveLength(2000);
  expect(reads).toEqual([bigId]);

  started = Date.now();
  await store.getState().active!.getState().send({ text: 'one more' });
  await wait(40);
  expect(Date.now() - started).toBeLessThan(SEND_MS);
  const put = writes.flatMap((change) => change.put ?? []).map((record) => record.message.text);
  expect([...new Set(put)].sort()).toEqual(['ok', 'one more']);
  expect(put.length).toBeLessThanOrEqual(6);
  expect((await inner.read(bigId))?.messages).toHaveLength(2002);

  started = Date.now();
  const hits = await store.getState().search('number 1999');
  expect(Date.now() - started).toBeLessThan(SEARCH_MS);
  expect(hits.map((hit) => [hit.chatId, hit.where])).toEqual([[bigId, 'message']]);

  const extra = await store.getState().importChats(JSON.stringify([{ role: 'user', content: 'one too many' }]));
  await wait(40);
  expect(extra.added).toBe(1);
  expect(store.getState().saving.state).toBe('full');
  expect(store.getState().saving.unsavedIds).toHaveLength(1);
  expect(await inner.heads()).toHaveLength(1000);
  store.getState().close();
  inner.close();
}, 60_000);
