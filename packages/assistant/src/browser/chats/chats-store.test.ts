import 'fake-indexeddb/auto';
import type { StoreApi } from 'zustand/vanilla';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import type { ConversationState } from '../../chat/panel/conversation-store';
import type { ChatMessage, ChatTransport, SendOptions } from '../keys/chat-transport';
import { createMemoryBackend, type ChatBackend, type ChatChange } from './chat-backend';
import { importChats } from './chat-export';
import type { ChatFile, SavedChat, SavedMessage } from './chat-format';
import type { SummaryRequest } from './chats-settings';
import { createChatsStore, type ChatsState } from './chats-store';
import { createIdbBackend } from './idb-backend';
import { isPreview } from './preview-rule';

type Seen = { messages: ChatMessage[]; options: SendOptions | undefined };
type Script = (question: string, turn: number) => unknown[];
type Call = { method: string; id?: string; change?: ChatChange };
type Chats = StoreApi<ChatsState>;

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
const PRICES = { currency: 'USD', perTokens: 1_000_000, models: { 'claude-haiku-4-5': { in: 1, out: 5, cacheRead: 0.1, cacheWrite: 1.25 } } };
const CONTEXT = { now: 1, newId: () => 'x', libraryVersion: '0' };
const opened: Chats[] = [];
let databases = 0;

afterEach(() => {
  for (const store of opened.splice(0)) store.getState().close();
  vi.restoreAllMocks();
});

async function until(test: () => boolean | Promise<boolean>, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!(await test())) {
    if (Date.now() > end) throw new Error('waited in vain');
    await wait(5);
  }
}

function freshName(): string {
  databases += 1;
  return `chats-test-${databases}`;
}

function noteOf(question: string, turn: number): Record<string, unknown> {
  return { topic: 'kitchen worktop', question, answer: `It was answered ${turn}.`, pages: [{ address: '/guides/worktops', title: 'Worktops', summary: 'About worktops' }], at: 1000 + turn };
}

const plainTurn: Script = (question, turn) => [
  { type: 'model', provider: 'anthropic', model: 'claude-haiku-4-5' },
  { type: 'text', delta: 'Answer to ' },
  { type: 'text', delta: question },
  { type: 'turn', topic: 'kitchen worktop', question: `english ${question}`, language: 'en', about: 'yes', note: noteOf(question, turn) },
  { type: 'usage', inputTokens: 1200, outputTokens: 90, cacheReadTokens: 1000, cacheWriteTokens: 100, contextTokens: 800, contextLimit: 4000 },
  { type: 'done' },
];

const textOnly: Script = (question) => [{ type: 'text', delta: `Answer to ${question}` }, { type: 'done' }];

function transport(script: Script = plainTurn, seen: Seen[] = [], gap = 1): ChatTransport {
  let turn = 0;
  return {
    async *send(messages, options) {
      turn += 1;
      seen.push({ messages: structuredClone(messages), options });
      for (const event of script(messages[messages.length - 1]?.content ?? '', turn)) {
        await wait(gap);
        if (options?.signal?.aborted) return;
        yield event as ChatEvent;
      }
    },
  };
}

function recorder(inner: ChatBackend = createMemoryBackend()): { backend: ChatBackend; calls: Call[] } {
  const calls: Call[] = [];
  const backend: ChatBackend = {
    heads: () => (calls.push({ method: 'heads' }), inner.heads()),
    read: (id) => (calls.push({ method: 'read', id }), inner.read(id)),
    write: (id, change) => (calls.push({ method: 'write', id, change }), inner.write(id, change)),
    remove: (id) => (calls.push({ method: 'remove', id }), inner.remove(id)),
    scan: (visit, signal) => (calls.push({ method: 'scan' }), inner.scan(visit, signal)),
    watch: (listener) => (calls.push({ method: 'watch' }), inner.watch(listener)),
    close: () => (calls.push({ method: 'close' }), inner.close()),
  };
  return { backend, calls };
}

async function make(given: ChatTransport, settings: Parameters<typeof createChatsStore>[1] = {}): Promise<Chats> {
  const store = createChatsStore(given, settings);
  opened.push(store);
  await until(() => store.getState().ready);
  return store;
}

const chatOf = (store: Chats): ConversationState => store.getState().active!.getState();
const names = (store: Chats): string[] => store.getState().chats.map((chat) => chat.name);
const ids = (store: Chats): string[] => store.getState().chats.map((chat) => chat.id);
const texts = (store: Chats): string[] => chatOf(store).messages.map((message) => message.content);
const quiet = async (store: Chats): Promise<void> => {
  await until(() => store.getState().busyIds.length === 0);
  await wait(30);
};

async function ask(store: Chats, text: string): Promise<void> {
  await chatOf(store).send({ text });
  await quiet(store);
}

async function saved(store: Chats, id: string): Promise<SavedChat> {
  return (JSON.parse((await store.getState().exportChat(id, 'json'))!.text) as ChatFile).chats[0]!;
}

describe('the list of chats', () => {
  it('makes, opens, renames and pins chats, and never saves an empty new chat', async () => {
    const { backend, calls } = recorder();
    const store = await make(transport(), { backend });
    const first = store.getState().activeId!;
    expect(names(store)).toEqual(['New chat']);
    await ask(store, 'How do I choose a kitchen worktop?');
    const second = store.getState().newChat();
    expect(second).not.toBe(first);
    expect(store.getState().newChat()).toBe(second);
    expect(ids(store).sort()).toEqual([first, second].sort());
    await store.getState().open(first);
    await wait(40);
    expect(store.getState().activeId).toBe(first);
    expect(ids(store)).toEqual([first]);
    expect(calls.filter((call) => call.id === second)).toEqual([]);
    expect(calls.some((call) => call.method === 'write' && call.id === first)).toBe(true);

    store.getState().rename(first, '  My   kitchen  ');
    expect(store.getState().chats[0]).toMatchObject({ name: 'My kitchen', nameByHand: true });
    const third = store.getState().newChat();
    await ask(store, 'a newer chat');
    expect(ids(store)).toEqual([third, first]);
    store.getState().pin(first, true);
    expect(ids(store)).toEqual([first, third]);
    store.getState().pin(first, false);
    expect(ids(store)).toEqual([third, first]);
    store.getState().rename(first, '   ');
    expect(store.getState().chats[1]).toMatchObject({ name: 'My kitchen', nameByHand: false });
    await wait(40);
    const kept = await backend.read(first);
    expect(kept?.head).toMatchObject({ name: 'My kitchen', nameByHand: false, pinned: false, messageCount: 2, questionCount: 1 });
  });

  it('offers undo for delete and clear, ends the offer after undoMs, and a second delete settles the first', async () => {
    const { backend } = recorder();
    const store = await make(transport(), { backend, undoMs: 1000 });
    const a = store.getState().activeId!;
    await ask(store, 'first chat question');
    const b = store.getState().newChat();
    await ask(store, 'second chat question');

    store.getState().remove(a);
    expect(ids(store)).toEqual([b]);
    expect(store.getState().undo).toMatchObject({ kind: 'delete', chatId: a });
    store.getState().undoLast();
    await until(() => store.getState().activeId === a);
    expect(store.getState().undo).toBeNull();
    expect(ids(store).sort()).toEqual([a, b].sort());
    expect(texts(store)).toEqual(['first chat question', 'Answer to first chat question']);

    await store.getState().clear(a);
    expect(texts(store)).toEqual([]);
    expect(store.getState().chats.find((chat) => chat.id === a)).toMatchObject({ messageCount: 0, questionCount: 0, bytes: 0 });
    expect(store.getState().undo).toMatchObject({ kind: 'clear', chatId: a });
    store.getState().undoLast();
    await until(() => texts(store).length === 2);
    expect(texts(store)).toEqual(['first chat question', 'Answer to first chat question']);
    expect(store.getState().chats.find((chat) => chat.id === a)).toMatchObject({ messageCount: 2, questionCount: 1 });
    await until(async () => (await backend.read(a))?.messages.length === 2);
    expect((await backend.read(a))?.messages).toHaveLength(2);

    store.getState().remove(a);
    store.getState().remove(b);
    expect(store.getState().undo).toMatchObject({ kind: 'delete', chatId: b });
    await until(async () => (await backend.read(a)) === undefined, 500);
    store.getState().undoLast();
    await until(() => store.getState().activeId === b);
    expect(ids(store)).toEqual([b]);

    const removedAt = Date.now();
    store.getState().remove(b);
    expect(store.getState().undo).toMatchObject({ kind: 'delete', chatId: b });
    await until(() => store.getState().undo === null);
    expect(Date.now() - removedAt).toBeGreaterThanOrEqual(990);
    store.getState().undoLast();
    await until(async () => (await backend.read(b)) === undefined);
    expect(ids(store)).not.toContain(b);
    expect(await backend.read(b)).toBeUndefined();
  });

  it('never brings a deleted chat back after a reload, also when the window closed inside the undo time', async () => {
    const name = freshName();
    const first = await make(transport(), { databaseName: name, undoMs: 60_000 });
    const a = first.getState().activeId!;
    await ask(first, 'chat to delete');
    const b = first.getState().newChat();
    await ask(first, 'chat to keep');
    first.getState().remove(a);
    const raw = createIdbBackend({ name });
    await until(async () => typeof (await raw.read(a))?.head.deletedAt === 'number');

    const reloaded = await make(transport(), { databaseName: name, undoMs: 60_000 });
    expect(ids(reloaded)).toContain(b);
    expect(ids(reloaded)).not.toContain(a);
    expect(await reloaded.getState().search('delete')).toEqual([]);
    expect((await reloaded.getState().search('keep')).map((hit) => hit.chatId)).toEqual([b]);
    expect((await raw.read(a))?.head.deletedAt).not.toBeNull();

    const later = await make(transport(), { databaseName: name, undoMs: 60_000, now: () => Date.now() + 200_000 });
    expect(ids(later)).toContain(b);
    expect(ids(later)).not.toContain(a);
    await until(async () => (await raw.read(a)) === undefined);
    expect((await raw.read(b))?.messages).toHaveLength(2);
    raw.close();
  });
});

describe('an answer still being written', () => {
  it('goes on after another chat is opened, is named in busyIds, and is saved when it ends', async () => {
    const { backend } = recorder();
    const store = await make(transport(plainTurn, [], 15), { backend });
    const a = store.getState().activeId!;
    const sending = chatOf(store).send({ text: 'long answer please' });
    await wait(25);
    const b = store.getState().newChat();
    expect(store.getState().busyIds).toEqual([a]);
    expect(store.getState().activeId).toBe(b);
    await sending;
    await quiet(store);
    expect(store.getState().busyIds).toEqual([]);
    expect((await backend.read(a))?.messages.map((item) => item.message.text)).toEqual(['long answer please', 'Answer to long answer please']);
    await store.getState().open(a);
    expect(texts(store)).toEqual(['long answer please', 'Answer to long answer please']);
  });
});

describe('names, titles and notes', () => {
  const named: Script = (question, turn) => {
    const topic = turn < 3 ? 'kitchen worktop' : turn === 3 ? 'wardrobe doors' : 'beds';
    const words: Record<number, { name: string; title: string }> = {
      1: { name: 'Kitchen worktop', title: 'Choosing a kitchen worktop' },
      2: { name: 'Should not apply', title: 'Nor should this' },
      3: { name: 'Wardrobe doors and more words', title: 'Wardrobe doors' },
      4: { name: 'Beds', title: 'Bed sizes' },
    };
    const note = { ...noteOf(question, turn), topic };
    const joined = { topic, question: 'both earlier questions', answer: 'Joined answer.', pages: [], at: 1002, joined: 2 };
    return [
      { type: 'text', delta: `Answer to ${question}` },
      { type: 'turn', topic, question, language: 'en', about: 'yes', ...words[turn], note, ...(turn === 2 ? { notes: [joined] } : {}) },
      { type: 'done' },
    ];
  };

  it('takes name and title from the turn, only when the topic changes, clamps the name, and keeps a name given by hand', async () => {
    const store = await make(transport(named), { backend: 'memory' });
    const head = () => store.getState().chats[0]!;
    const sending = chatOf(store).send({ text: 'How do I choose a kitchen worktop?' });
    await wait(0);
    expect(head()).toMatchObject({ name: 'Choose kitchen', title: 'How do I choose a kitchen worktop' });
    await sending;
    await quiet(store);
    expect(head()).toMatchObject({ name: 'Kitchen worktop', title: 'Choosing a kitchen worktop', topics: ['kitchen worktop'], nameByHand: false });
    await ask(store, 'and the price?');
    expect(head()).toMatchObject({ name: 'Kitchen worktop', title: 'Choosing a kitchen worktop', topics: ['kitchen worktop'] });
    await ask(store, 'now wardrobe doors');
    expect(head()).toMatchObject({ name: 'Wardrobe doors and', title: 'Wardrobe doors', topics: ['kitchen worktop', 'wardrobe doors'] });
    store.getState().rename(head().id, 'My own name');
    await ask(store, 'and beds');
    expect(head()).toMatchObject({ name: 'My own name', nameByHand: true, title: 'Bed sizes', topics: ['kitchen worktop', 'wardrobe doors', 'beds'], language: 'en' });
  });

  it('keeps a name given by hand before the first question', async () => {
    const store = await make(transport(named), { backend: 'memory' });
    store.getState().rename(store.getState().activeId!, 'Named first');
    await ask(store, 'How do I choose a kitchen worktop?');
    expect(store.getState().chats[0]).toMatchObject({ name: 'Named first', nameByHand: true, title: 'Choosing a kitchen worktop' });
  });

  it('appends a note per answer, takes the list in turn.notes instead, and sends the notes back with lastAnswerAt', async () => {
    const seen: Seen[] = [];
    const store = await make(transport(named, seen), { backend: 'memory' });
    const id = store.getState().activeId!;
    await ask(store, 'one');
    await ask(store, 'two');
    await ask(store, 'three');
    await ask(store, 'four');
    const chat = await saved(store, id);
    const answers = chat.messages.filter((message) => message.who === 'assistant');
    const joined = { topic: 'kitchen worktop', question: 'both earlier questions', answer: 'Joined answer.', pages: [], at: 1002, joined: 2 };
    const third = { ...noteOf('three', 3), topic: 'wardrobe doors' };
    expect(seen[0]!.options).not.toHaveProperty('notes');
    expect(seen[0]!.options).not.toHaveProperty('lastAnswerAt');
    expect(seen[1]!.options).toMatchObject({ notes: [noteOf('one', 1)], lastAnswerAt: answers[0]!.at });
    expect(seen[2]!.options).toMatchObject({ notes: [joined], lastAnswerAt: answers[1]!.at });
    expect(seen[3]!.options).toMatchObject({ notes: [joined, third], lastAnswerAt: answers[2]!.at });
    expect(chat.notes).toEqual([joined, third, { ...noteOf('four', 4), topic: 'beds' }]);
  });
});

describe('summary and info', () => {
  const long: Script = (question, turn) => [
    { type: 'model', provider: 'anthropic', model: turn === 3 ? 'unpriced-model' : 'claude-haiku-4-5' },
    { type: 'text', delta: `Answer to ${question}` },
    { type: 'turn', topic: 'kitchen worktop', question, language: 'en', about: 'yes', note: { ...noteOf(question, turn), answer: `Answer ${turn} ${'with many more words than fit '.repeat(6)}` } },
    { type: 'usage', inputTokens: 1200, outputTokens: 90, cacheReadTokens: 1000, cacheWriteTokens: 100, contextTokens: 800, contextLimit: 4000 },
    { type: 'done' },
  ];
  const wordCount = (text: string): number => text.split(/\s+/).filter((word) => word !== '').length;

  it('asks the model for a summary only when the info is opened and an answer is newer than the summary', async () => {
    const requests: SummaryRequest[] = [];
    let clock = 1000;
    const store = await make(transport(long), {
      backend: 'memory',
      summaryWords: 12,
      now: () => (clock += 10),
      summarise: async (request) => {
        requests.push(request);
        return `Summary ${requests.length} ${'word '.repeat(40)}`;
      },
    });
    const id = store.getState().activeId!;
    await ask(store, 'first question');
    expect(requests).toHaveLength(0);
    const first = await store.getState().info(id);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ title: 'First question', language: 'en', lastQuestion: 'first question', maxWords: 12 });
    expect(requests[0]!.notes).toHaveLength(1);
    expect(first?.summary).toMatchObject({ by: 'model' });
    expect(first!.summary!.text.startsWith('Summary 1 word')).toBe(true);
    expect(wordCount(first!.summary!.text.replace('…', ''))).toBe(12);
    expect(store.getState().chats[0]!.summary).toEqual(first!.summary);
    await store.getState().info(id);
    expect(requests).toHaveLength(1);
    await ask(store, 'second question');
    expect(requests).toHaveLength(1);
    const second = await store.getState().info(id);
    expect(requests).toHaveLength(2);
    expect(second!.summary!.text.startsWith('Summary 2')).toBe(true);
  });

  it.each([
    ['summaryByModel is false', { summaryByModel: false }],
    ['no summarise is given', { summarise: null }],
  ])('never asks the model when %s, and the plain summary stays within the word limit', async (_name, extra) => {
    const summarise = vi.fn(async () => 'from the model');
    const store = await make(transport(long), { backend: 'memory', summaryWords: 12, summarise, ...extra });
    const id = store.getState().activeId!;
    await ask(store, 'first question');
    await ask(store, 'second question');
    const info = await store.getState().info(id);
    expect(summarise).not.toHaveBeenCalled();
    expect(info?.summary).toMatchObject({ by: 'notes' });
    expect(info!.summary!.text.startsWith('Answer 1 with many more words')).toBe(true);
    expect(wordCount(info!.summary!.text)).toBeLessThanOrEqual(12);
    expect(wordCount(info!.summary!.text)).toBeGreaterThan(6);
  });

  it('counts questions, models, tokens, cost and context share, and marks the cost incomplete without a price', async () => {
    const store = await make(transport(long), { backend: 'memory', prices: PRICES, summaryByModel: false });
    const id = store.getState().activeId!;
    await ask(store, 'first question');
    await ask(store, 'second question');
    const priced = await store.getState().info(id);
    expect(priced).toMatchObject({
      questions: 2,
      answers: 2,
      models: [{ provider: 'anthropic', model: 'claude-haiku-4-5', answers: 2 }],
      tokens: { in: 2400, cacheRead: 2000, cacheWrite: 200, out: 180 },
      context: { used: 800, limit: 4000, share: 0.2 },
      language: 'en',
      topics: ['kitchen worktop'],
    });
    expect(priced!.cost).toMatchObject({ currency: 'USD', complete: true });
    expect(priced!.cost!.amount).toBeCloseTo(0.00155, 9);
    await ask(store, 'third question');
    const mixed = await store.getState().info(id);
    expect(mixed!.cost).toMatchObject({ complete: false });
    expect(mixed!.cost!.amount).toBeCloseTo(0.00155, 9);
    expect(mixed!.models).toEqual([
      { provider: 'anthropic', model: 'claude-haiku-4-5', answers: 2 },
      { provider: 'anthropic', model: 'unpriced-model', answers: 1 },
    ]);
  });

  it('gives null where nothing is known', async () => {
    const store = await make(transport(textOnly), { backend: 'memory', prices: PRICES });
    const id = store.getState().activeId!;
    await ask(store, 'first question');
    expect(await store.getState().info(id)).toMatchObject({
      questions: 1,
      answers: 1,
      models: [],
      tokens: { in: 0, cacheRead: 0, cacheWrite: 0, out: 0 },
      cost: null,
      context: null,
      language: null,
      topics: [],
    });
    expect(await store.getState().info('no-such-chat')).toBeNull();
  });
});

describe('what is saved of an answer', () => {
  it('keeps every field of the events, and an unknown event does no harm', async () => {
    const rich: Script = (question, turn) => [
      { type: 'mystery', anything: [1, 2, 3] },
      { type: 'failover', from: 'model-a', to: 'model-b', reason: 'overloaded' },
      { type: 'model', provider: 'first', model: 'model-b' },
      { type: 'text', delta: 'Answer to ' },
      { type: 'mystery' },
      { type: 'text', delta: question },
      { type: 'turn', topic: 'kitchen worktop', question: `english ${question}`, language: 'hi', about: 'unsure', note: noteOf(question, turn) },
      {
        type: 'usage',
        provider: 'anthropic',
        model: 'claude-haiku-4-5',
        inputTokens: 1200,
        outputTokens: 90,
        cacheReadTokens: 1000,
        cacheWriteTokens: 100,
        firstWordMs: 420,
        totalMs: 900,
        contextTokens: 800,
        contextLimit: 4000,
        maxOutputTokens: 1024,
        cached: true,
        rulesVersion: 'r1',
        effort: 'low',
        thinking: 'off',
        credits: 2,
        history: { sent: 'notes', turns: 1, notes: 3 },
      },
      { type: 'done' },
    ];
    let clock = 5000;
    const store = await make(transport(rich), { backend: 'memory', now: () => (clock += 10) });
    const id = store.getState().activeId!;
    await ask(store, 'रसोई का काउंटर?');
    expect(chatOf(store).status).toBe('idle');
    expect(texts(store)).toEqual(['रसोई का काउंटर?', 'Answer to रसोई का काउंटर?']);
    const answer = (await saved(store, id)).messages[1]!.answer!;
    expect(answer).toEqual({
      provider: 'anthropic',
      model: 'claude-haiku-4-5',
      rulesVersion: 'r1',
      settings: { effort: 'low', thinking: 'off', limits: { maxOutputTokens: 1024 } },
      history: { sent: 'notes', turns: 1, notes: 3 },
      tokens: { in: 1200, cacheRead: 1000, cacheWrite: 100, out: 90, context: 800, contextLimit: 4000 },
      credits: 2,
      seconds: { firstWord: expect.any(Number), total: expect.any(Number), firstWordAtServer: 0.42, totalAtServer: 0.9 },
      sources: [],
      question: 'english रसोई का काउंटर?',
      topic: 'kitchen worktop',
      language: 'hi',
      about: 'unsure',
      note: noteOf('रसोई का काउंटर?', 1),
      notice: null,
      error: null,
      helpful: null,
      helpfulNote: null,
      fromSavedAnswer: true,
      withoutModel: false,
      failovers: [{ from: 'model-a', to: 'model-b', reason: 'overloaded' }],
      refusals: [],
      proposal: null,
    });
    expect(answer.seconds.firstWord).toBeGreaterThan(0);
    expect(answer.seconds.total).toBeGreaterThan(answer.seconds.firstWord!);
  });

  it('keeps replaced messages marked edit or retry, and every failed attempt as its own record', async () => {
    const store = await make(transport(textOnly), { backend: 'memory' });
    const id = store.getState().activeId!;
    await ask(store, 'first');
    await ask(store, 'second');
    await chatOf(store).editQuestion(chatOf(store).messages[2]!.id, 'second, edited');
    await quiet(store);
    await chatOf(store).answerAgain(chatOf(store).messages[3]!.id);
    await quiet(store);
    expect(texts(store)).toEqual(['first', 'Answer to first', 'second, edited', 'Answer to second, edited']);
    const marks = (await saved(store, id)).messages.map((message: SavedMessage) => [message.who, message.text, message.replaced]);
    expect(marks).toEqual([
      ['person', 'first', null],
      ['assistant', 'Answer to first', null],
      ['person', 'second', 'edit'],
      ['assistant', 'Answer to second', 'edit'],
      ['person', 'second, edited', null],
      ['assistant', 'Answer to second, edited', 'retry'],
      ['assistant', 'Answer to second, edited', null],
    ]);

    const failing = await make(transport(() => [{ type: 'error', code: 'rate_limited' }]), { backend: 'memory' });
    const failingId = failing.getState().activeId!;
    await ask(failing, 'will fail');
    expect(chatOf(failing).status).toBe('failed');
    await chatOf(failing).retryLast();
    await quiet(failing);
    await chatOf(failing).retryLast();
    await quiet(failing);
    const attempts = (await saved(failing, failingId)).messages;
    expect(attempts.map((message) => [message.who, message.text, message.answer?.error ?? null])).toEqual([
      ['person', 'will fail', null],
      ['assistant', '', 'rate_limited'],
      ['assistant', '', 'rate_limited'],
      ['assistant', '', 'rate_limited'],
    ]);
    expect(new Set(attempts.map((message) => message.id)).size).toBe(4);
    expect(texts(failing)).toEqual(['will fail']);
  });

  it('sends the file data only with the newest question and saves the name and size only', async () => {
    const seen: Seen[] = [];
    const { backend } = recorder();
    const store = await make(transport(textOnly, seen), { backend });
    const id = store.getState().activeId!;
    const file = new Blob(['picture bytes'], { type: 'image/png' });
    const data = btoa('picture bytes');
    await chatOf(store).send({ text: 'look at this', files: [{ name: 'room.png', size: 13, type: 'image/png', file }] });
    await quiet(store);
    await ask(store, 'and now?');
    expect(seen[0]!.messages.at(-1)).toEqual({ role: 'user', content: 'look at this', files: [{ name: 'room.png', type: 'image/png', size: 13, data }] });
    expect(seen[1]!.messages[0]).toEqual({ role: 'user', content: 'look at this' });
    expect(JSON.stringify(seen[1]!.messages)).not.toContain(data);
    const json = (await store.getState().exportChat(id, 'json'))!.text;
    expect((JSON.parse(json) as ChatFile).chats[0]!.messages[0]!.attachments).toEqual([{ name: 'room.png', size: 13 }]);
    expect(json).not.toContain(data);
    expect(JSON.stringify(await backend.read(id))).not.toContain(data);
  });
});

describe('picture previews', () => {
  const BIG = `data:image/jpeg;base64,${'A'.repeat(4000)}`;
  const SMALL = `data:image/webp;base64,${'B'.repeat(200)}`;
  const picture = { name: 'room.png', size: 13, type: 'image/png', file: new Blob(['picture bytes'], { type: 'image/png' }) };
  const little = { name: 'tile.webp', size: 9, type: 'image/webp', file: new Blob(['tile bytes'], { type: 'image/webp' }) };
  const pdf = { name: 'plan.pdf', size: 4, type: 'application/pdf', file: new Blob(['%PDF'], { type: 'application/pdf' }) };
  const svg = { name: 'logo.svg', size: 5, type: 'image/svg+xml', file: new Blob(['<svg/>'], { type: 'image/svg+xml' }) };
  const answers: Readonly<Record<string, string>> = {
    'image/png': BIG,
    'image/webp': SMALL,
    'application/pdf': 'data:application/pdf;base64,AAAA',
    'image/svg+xml': 'data:image/svg+xml;base64,AAAA',
  };
  const maker = () => vi.fn(async (blob: Blob, _limits: { maxSide: number; maxBytes: number }): Promise<string | null> => answers[blob.type] ?? null);
  const previews = (chat: SavedChat): (string | null)[][] => chat.messages.filter((message) => message.who === 'person').map((message) => message.attachments.map((item) => item.preview ?? null));

  it('makes and saves none unless switched on', async () => {
    const makePreview = maker();
    const store = await make(transport(textOnly), { backend: 'memory', makePreview });
    await chatOf(store).send({ text: 'no previews by default', files: [picture, pdf] });
    await quiet(store);
    expect(makePreview).not.toHaveBeenCalled();
    expect((await saved(store, store.getState().activeId!)).messages[0]!.attachments).toEqual([
      { name: 'room.png', size: 13 },
      { name: 'plan.pdf', size: 4 },
    ]);
  });

  it('keeps a preview of a picture only, within the limits asked for, never on the wire, and shows it after a reload', async () => {
    const makePreview = maker();
    const seen: Seen[] = [];
    const name = freshName();
    const store = await make(transport(textOnly, seen), { databaseName: name, keepPreviews: true, makePreview, previewMaxSide: 200, previewMaxBytes: 9000 });
    const id = store.getState().activeId!;
    await chatOf(store).send({ text: 'change my bedroom', files: [picture, pdf, svg] });
    await quiet(store);
    expect(makePreview).toHaveBeenCalledTimes(3);
    for (const call of makePreview.mock.calls) expect(call[1]).toEqual({ maxSide: 200, maxBytes: 9000 });
    expect(JSON.stringify(seen[0]!.messages)).not.toContain('preview');
    expect(JSON.stringify(seen[0]!.messages)).not.toContain(BIG.slice(0, 60));
    const json = (await store.getState().exportChat(id, 'json'))!.text;
    const chat = (JSON.parse(json) as ChatFile).chats[0]!;
    expect(chat.messages[0]!.attachments).toEqual([
      { name: 'room.png', size: 13, preview: BIG },
      { name: 'plan.pdf', size: 4 },
      { name: 'logo.svg', size: 5 },
    ]);
    const back = importChats(json, CONTEXT);
    expect(back.problems).toEqual([]);
    expect(back.chats).toEqual([chat]);
    const reloaded = await make(transport(textOnly), { databaseName: name });
    await reloaded.getState().open(id);
    expect(chatOf(reloaded).messages[0]!.files?.map((item) => [item.name, item.preview ?? null])).toEqual([
      ['room.png', BIG],
      ['plan.pdf', null],
      ['logo.svg', null],
    ]);

    expect(importChats(json.replace('data:image/jpeg', 'data:application/pdf'), CONTEXT).problems).toEqual([
      '.chats[0].messages[0].attachments[0].preview does not have the form it must have',
    ]);
    expect(importChats(json.replace(BIG, `data:image/jpeg;base64,${'A'.repeat(100_001)}`), CONTEXT).problems).toHaveLength(1);
    expect(importChats(json.replace(BIG, 'https://example.com/a.jpg'), CONTEXT).problems).toHaveLength(1);
    expect([BIG, SMALL, 'data:image/png;base64,AAAA'].map(isPreview)).toEqual([true, true, true]);
    expect(['data:image/svg+xml;base64,AAAA', 'data:image/gif;base64,AAAA', `data:image/jpeg;base64,${'A'.repeat(100_001)}`, 7, null].map(isPreview)).toEqual([false, false, false, false, false]);
  });

  it('saves the words without the previews when storage is full, and the previews again when there is room', async () => {
    const name = freshName();
    const store = await make(transport(textOnly), { databaseName: name, keepPreviews: true, makePreview: maker(), maxBytes: 3000 });
    const id = store.getState().activeId!;
    await chatOf(store).send({ text: 'storage is nearly full', files: [picture] });
    await quiet(store);
    expect(store.getState().saving).toEqual({ state: 'saved', unsavedIds: [], previewsLeftOut: true });
    await chatOf(store).send({ text: 'a small one fits', files: [little] });
    await quiet(store);
    expect(store.getState().saving).toEqual({ state: 'saved', unsavedIds: [], previewsLeftOut: false });
    const reloaded = await make(transport(textOnly), { databaseName: name });
    expect(previews(await saved(reloaded, id))).toEqual([[null], [SMALL]]);
    expect((await saved(reloaded, id)).messages.map((message) => message.text)).toEqual(['storage is nearly full', 'Answer to storage is nearly full', 'a small one fits', 'Answer to a small one fits']);
  });
});

describe('storage', () => {
  it('lets two windows on one database rename, pin and append without losing anything', async () => {
    const name = freshName();
    const one = await make(transport(textOnly), { databaseName: name });
    const id = one.getState().activeId!;
    await ask(one, 'first question');
    const two = await make(transport(textOnly), { databaseName: name });
    expect(ids(two)).toContain(id);
    two.getState().pin(id, true);
    one.getState().rename(id, 'Renamed here');
    const headIn = (store: Chats) => store.getState().chats.find((chat) => chat.id === id);
    await until(() => [one, two].every((store) => headIn(store)?.name === 'Renamed here' && headIn(store)?.pinned === true));
    await two.getState().open(id);
    await Promise.all([chatOf(two).send({ text: 'from the second window' }), chatOf(one).send({ text: 'from the first window' })]);
    const all = ['first question', 'Answer to first question', 'from the second window', 'Answer to from the second window', 'from the first window', 'Answer to from the first window'].sort();
    await until(() => [one, two].every((store) => texts(store).length === 6));
    expect([...texts(one)].sort()).toEqual(all);
    expect([...texts(two)].sort()).toEqual(all);
    const third = await make(transport(textOnly), { databaseName: name });
    await third.getState().open(id);
    expect([...texts(third)].sort()).toEqual(all);
    expect(headIn(third)).toMatchObject({ name: 'Renamed here', pinned: true, messageCount: 6, questionCount: 3 });
  });

  it('goes on chatting when the space is used up, names the unsaved chat, deletes nothing saved, and saves it once a chat is deleted', async () => {
    const sized = await make(transport(textOnly), { backend: 'memory' });
    await ask(sized, 'a question of the usual length');
    const oneTurn = sized.getState().chats[0]!.bytes;
    const name = freshName();
    const store = await make(transport(textOnly), { databaseName: name, maxBytes: Math.round(oneTurn * 2.5), undoMs: 40 });
    const a = store.getState().activeId!;
    await ask(store, 'a question of the usual length');
    expect(store.getState().saving).toEqual({ state: 'saved', unsavedIds: [], previewsLeftOut: false });
    const b = store.getState().newChat();
    await ask(store, 'b question of the usual length');
    await ask(store, 'and one more in the same chat');
    expect(store.getState().saving).toEqual({ state: 'full', unsavedIds: [b], previewsLeftOut: false });
    expect(texts(store)).toHaveLength(4);
    const raw = createIdbBackend({ name });
    expect((await raw.read(a))?.messages).toHaveLength(2);
    expect((await raw.read(b))?.messages.length ?? 0).toBeLessThan(4);
    store.getState().remove(a);
    await until(() => store.getState().saving.state === 'saved');
    expect(store.getState().saving.unsavedIds).toEqual([]);
    expect(await raw.read(a)).toBeUndefined();
    expect((await raw.read(b))?.messages.map((item) => item.message.text)).toEqual([
      'b question of the usual length',
      'Answer to b question of the usual length',
      'and one more in the same chat',
      'Answer to and one more in the same chat',
    ]);
    raw.close();
  });

  it('refuses a chat over the limit of chats without touching the saved ones', async () => {
    const { backend } = recorder();
    const store = await make(transport(textOnly), { backend, maxChats: 2 });
    const first = store.getState().activeId!;
    await ask(store, 'chat one');
    store.getState().newChat();
    await ask(store, 'chat two');
    const third = store.getState().newChat();
    await ask(store, 'chat three');
    expect(store.getState().saving).toEqual({ state: 'full', unsavedIds: [third], previewsLeftOut: false });
    expect(await backend.heads()).toHaveLength(2);
    expect((await backend.read(first))?.messages).toHaveLength(2);
    expect(texts(store)).toEqual(['chat three', 'Answer to chat three']);
    expect(store.getState().chats).toHaveLength(3);
  });

  it('goes on chatting when storage is not allowed, and says unavailable or full', async () => {
    const broken = (write: () => Promise<never>, heads: () => Promise<never>): ChatBackend => ({
      heads,
      read: async () => undefined,
      write,
      remove: async () => undefined,
      scan: async () => undefined,
      watch: () => () => undefined,
      close: () => undefined,
    });
    const no = async (): Promise<never> => {
      throw new Error('no');
    };
    const refused = await make(transport(textOnly), { backend: broken(no, no) });
    await ask(refused, 'hello there');
    expect(refused.getState().saving).toEqual({ state: 'unavailable', unsavedIds: [refused.getState().activeId], previewsLeftOut: false });
    expect(texts(refused)).toEqual(['hello there', 'Answer to hello there']);
    expect(names(refused)).toEqual(['Hello there']);

    const quotaFactory = {
      open: () => {
        const request: { result?: unknown; onsuccess?: () => void } = {};
        const database = {
          transaction: () => {
            const transaction: { error: unknown; onabort?: () => void; objectStore: () => unknown } = {
              error: new DOMException('The quota has been exceeded.', 'QuotaExceededError'),
              objectStore: () => ({
                get: () => {
                  setTimeout(() => transaction.onabort?.(), 0);
                  return {};
                },
                getAll: () => {
                  const asked: { result: unknown[]; onsuccess?: () => void } = { result: [] };
                  setTimeout(() => asked.onsuccess?.(), 0);
                  return asked;
                },
              }),
            };
            return transaction;
          },
          close: () => undefined,
        };
        setTimeout(() => {
          request.result = database;
          request.onsuccess?.();
        }, 0);
        return request;
      },
    } as unknown as IDBFactory;
    const quota = await make(transport(textOnly), { backend: createIdbBackend({ factory: quotaFactory, channel: () => null }) });
    await ask(quota, 'hello there');
    expect(quota.getState().saving).toEqual({ state: 'full', unsavedIds: [quota.getState().activeId], previewsLeftOut: false });
    expect(texts(quota)).toEqual(['hello there', 'Answer to hello there']);

    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('Not allowed here.', 'SecurityError');
    });
    const closedOff = await make(transport(textOnly), { databaseName: freshName() });
    await ask(closedOff, 'hello there');
    expect(closedOff.getState().saving.state).toBe('unavailable');
    expect(closedOff.getState().saving.unsavedIds).toEqual([closedOff.getState().activeId]);
    expect(texts(closedOff)).toEqual(['hello there', 'Answer to hello there']);
  });

  it('gives a replaced backend the same work as the memory one, and opens no database but the chats', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const session = async (store: Chats): Promise<unknown> => {
      const first = store.getState().activeId!;
      await ask(store, 'first chat question');
      store.getState().rename(first, 'Kept');
      store.getState().pin(first, true);
      const second = store.getState().newChat();
      await ask(store, 'second chat question');
      store.getState().remove(second);
      await until(() => store.getState().undo === null);
      await wait(40);
      const hits = await store.getState().search('answer first');
      const file = JSON.parse((await store.getState().exportAll('json')).text) as ChatFile;
      return {
        list: store.getState().chats.map((chat) => [chat.name, chat.pinned, chat.messageCount]),
        hits: hits.map((hit) => [hit.name, hit.where, hit.excerpt]),
        chats: file.chats.map((chat) => [chat.name, chat.messages.map((message) => message.text)]),
      };
    };
    const { backend, calls } = recorder();
    const byHand = await session(await make(transport(textOnly), { backend, undoMs: 40 }));
    const byMemory = await session(await make(transport(textOnly), { backend: 'memory', undoMs: 40 }));
    expect(byHand).toEqual(byMemory);
    expect(byHand).toEqual({
      list: [
        ['Kept', true, 2],
        ['New chat', false, 0],
      ],
      hits: [['Kept', 'message', 'Answer to first chat question']],
      chats: [['Kept', ['first chat question', 'Answer to first chat question']]],
    });
    expect([...new Set(calls.map((call) => call.method))].sort()).toEqual(['heads', 'remove', 'scan', 'watch', 'write']);
    expect(open).not.toHaveBeenCalled();
    const name = freshName();
    await session(await make(transport(textOnly), { databaseName: name, undoMs: 40 }));
    expect(open.mock.calls.length).toBeGreaterThan(0);
    expect([...new Set(open.mock.calls.map((call) => call[0]))]).toEqual([name]);
  });
});
