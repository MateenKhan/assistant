import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import type { ChatTransport } from '../keys/chat-transport';
import { importChats } from './chat-export';
import { CHAT_FORMAT, CHAT_FORMAT_VERSION, type ChatFile, type SavedMessage } from './chat-format';
import { CHAT_FILE_SCHEMA } from './chat-schema';
import { createChatsStore } from './chats-store';
import { safeFileName } from './file-name';
import { readChatFile } from './lift-format';
import { schemaProblems } from './schema-read';

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(test: () => boolean | Promise<boolean>, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (!(await test())) {
    if (Date.now() > end) throw new Error('waited in vain');
    await wait(2);
  }
}

function stopOf(signal: AbortSignal | undefined): Promise<void> {
  if (!signal) throw new Error('a slow answer needs a signal to stop it');
  return new Promise((resolve) => {
    if (signal.aborted) resolve();
    else signal.addEventListener('abort', () => resolve(), { once: true });
  });
}
const CONTEXT = { now: 5, newId: () => 'lifted', libraryVersion: '0.0.0' };
const SECRETS = ['sk-test-SECRETKEY', 'acct-778899', '203.0.113.77', 'device-4f4f4f', 'person@example.test'];

function scripted(): ChatTransport {
  return {
    async *send(messages, options) {
      const question = messages[messages.length - 1]?.content ?? '';
      const events: unknown[] = question.includes('fail')
        ? [{ type: 'error', code: 'rate_limited', apiKey: SECRETS[0] }]
        : question.includes('nothing')
          ? [{ type: 'notice', reason: 'not_found', text: 'I could not find that.', suggestions: ['Doors', 'Shelves'] }, { type: 'done' }]
          : [
              { type: 'model', provider: 'anthropic', model: 'claude-haiku-4-5', account: SECRETS[1] },
              { type: 'sources', sources: [{ id: 's1', title: 'Worktops', link: '/guides/worktops', kind: 'guide', score: 0.81, sent: 'whole', ip: SECRETS[2] }] },
              { type: 'text', delta: 'Answer to ' },
              { type: 'text', delta: question },
              ...(question.includes('slow') ? [{ type: 'hold' }] : []),
              {
                type: 'turn',
                topic: 'kitchen worktop',
                question: `english ${question}`,
                language: 'en',
                about: 'yes',
                device: SECRETS[3],
                note: { topic: 'kitchen worktop', question, answer: 'It was answered.', pages: [{ address: '/guides/worktops', title: 'Worktops', summary: 'About worktops' }], at: 7, email: SECRETS[4] },
              },
              { type: 'usage', inputTokens: 1200, outputTokens: 90, cacheReadTokens: 1000, cacheWriteTokens: 100, firstWordMs: 420, totalMs: 900, apiKey: SECRETS[0], address: SECRETS[2] },
              { type: 'identity', apiKey: SECRETS[0], account: SECRETS[1], ip: SECRETS[2], device: SECRETS[3], email: SECRETS[4] },
              { type: 'done' },
            ];
      for (const event of events) {
        if ((event as { type: string }).type === 'hold') {
          await stopOf(options?.signal);
          return;
        }
        await wait(1);
        if (options?.signal?.aborted) return;
        yield event as ChatEvent;
      }
    },
  };
}

async function fullChat(): Promise<{ json: string; md: string; file: ChatFile }> {
  let clock = 1_000;
  const store = createChatsStore(scripted(), { backend: 'memory', app: 'demo', appVersion: '1.0', now: () => (clock += 10) });
  await wait();
  const id = store.getState().activeId!;
  const chat = () => store.getState().active!.getState();
  await chat().send({ text: 'How do I choose a worktop?', files: [{ name: 'room.png', size: 2048 }], pages: ['/guides/worktops'] });
  await chat().send({ text: 'and the price?' });
  chat().rate(chat().messages[1]!.id, false, 'too short');
  await chat().editQuestion(chat().messages[2]!.id, 'and the cost?');
  await chat().answerAgain(chat().messages[3]!.id);
  await chat().send({ text: 'nothing like this exists' });
  await chat().send({ text: 'this will fail' });
  const stopping = chat().send({ text: 'slow answer please' });
  await until(() => chat().streaming?.content === 'Answer to slow answer please');
  chat().stop();
  await stopping;
  const exported = async (): Promise<string> => (await store.getState().exportChat(id, 'json'))!.text;
  await until(async () => (JSON.parse(await exported()) as ChatFile).chats[0]!.messages.some((message) => message.stopped));
  const json = await exported();
  const md = (await store.getState().exportChat(id, 'md'))!.text;
  return { json, md, file: JSON.parse(json) as ChatFile };
}

describe('the exported chat file', () => {
  it('holds every kind of turn and reads back equal field for field', async () => {
    const { json, file } = await fullChat();
    const messages = file.chats[0]!.messages;
    const some = (test: (message: SavedMessage) => boolean): SavedMessage | undefined => messages.find(test);
    expect(file.format).toBe(CHAT_FORMAT);
    expect(file.version).toBe(CHAT_FORMAT_VERSION);
    expect(some((message) => message.who === 'person' && message.replaced === 'edit')?.text).toBe('and the price?');
    expect(some((message) => message.editedFrom !== null)?.text).toBe('and the cost?');
    expect(some((message) => message.who === 'assistant' && message.replaced === 'retry')?.text).toBe('Answer to and the cost?');
    expect(some((message) => message.stopped)?.text).toBe('Answer to slow answer please');
    expect(some((message) => message.answer?.error === 'rate_limited')?.text).toBe('');
    expect(some((message) => message.answer?.notice != null)?.answer?.notice).toEqual({ reason: 'not_found', suggestions: ['Doors', 'Shelves'] });
    expect(messages[0]!.attachments).toEqual([{ name: 'room.png', size: 2048 }]);
    expect(messages[0]!.pages).toEqual(['/guides/worktops']);
    expect(messages[1]!.answer?.sources).toEqual([{ id: 's1', kind: 'guide', address: '/guides/worktops', title: 'Worktops', score: 0.81, sent: 'whole' }]);
    expect(messages[1]!.answer?.helpful).toBe(false);
    expect(messages[1]!.answer?.helpfulNote).toBe('too short');
    expect(schemaProblems(CHAT_FILE_SCHEMA, file)).toEqual([]);
    const back = importChats(json, CONTEXT);
    expect(back.problems).toEqual([]);
    expect(back.chats).toEqual(file.chats);
  });

  it('refuses an unknown field at every level and names it', async () => {
    const { file } = await fullChat();
    const planted = (plant: (copy: ChatFile) => void): string[] => {
      const copy = structuredClone(file);
      plant(copy);
      return readChatFile(copy, CONTEXT).problems;
    };
    const extra = (target: object): void => void Object.assign(target, { secret: 'x' });
    expect(planted((copy) => extra(copy))).toEqual(['.secret is not a known field']);
    expect(planted((copy) => extra(copy.chats[0]!))).toEqual(['.chats[0].secret is not a known field']);
    expect(planted((copy) => extra(copy.chats[0]!.messages[0]!))).toEqual(['.chats[0].messages[0].secret is not a known field']);
    expect(planted((copy) => extra(copy.chats[0]!.messages[1]!.answer!))).toEqual(['.chats[0].messages[1].answer.secret is not a known field']);
    expect(planted((copy) => extra(copy.chats[0]!.messages[1]!.answer!.sources[0]!))).toEqual([
      '.chats[0].messages[1].answer.sources[0].secret is not a known field',
    ]);
    expect(planted((copy) => extra(copy.chats[0]!.messages[1]!.answer!.tokens))).toEqual(['.chats[0].messages[1].answer.tokens.secret is not a known field']);
    expect(planted((copy) => extra(copy.chats[0]!.notes[0]!))).toEqual(['.chats[0].notes[0].secret is not a known field']);
    expect(readChatFile(structuredClone(file), CONTEXT).problems).toEqual([]);
  });

  it('keeps no key, account, address, device number or email from the events', async () => {
    const { json, md } = await fullChat();
    for (const secret of SECRETS) {
      expect(json).not.toContain(secret);
      expect(md).not.toContain(secret);
    }
    expect(json).toContain('claude-haiku-4-5');
    expect(md).toContain('Answer to How do I choose a worktop?');
  });
});

describe('older and foreign files', () => {
  const plain = [
    { role: 'user', content: 'old plain question about zebra crossings' },
    { role: 'assistant', content: 'old answer' },
    { role: 'system', content: 'not a turn' },
  ];

  it.each([
    ['a plain list of messages', plain],
    ['an object with messages', { messages: plain }],
  ])('lifts %s to version 1', (_name, value) => {
    const read = importChats(JSON.stringify(value), CONTEXT);
    expect(read.problems).toEqual([]);
    expect(read.chats).toHaveLength(1);
    const chat = read.chats[0]!;
    expect(chat.messages.map((message) => [message.who, message.text])).toEqual([
      ['person', 'old plain question about zebra crossings'],
      ['assistant', 'old answer'],
    ]);
    expect(chat.name).toBe('Old plain');
    expect(chat.title).toBe('Old plain question about zebra crossings');
    expect(chat.libraryVersion).toBe('0.0.0');
    expect(schemaProblems(CHAT_FILE_SCHEMA, { format: CHAT_FORMAT, version: CHAT_FORMAT_VERSION, exportedAt: 5, chats: read.chats })).toEqual([]);
  });

  it('refuses a newer version, a foreign object and a file that is not JSON, each with a clear sentence', () => {
    expect(importChats(JSON.stringify({ format: CHAT_FORMAT, version: CHAT_FORMAT_VERSION + 1, exportedAt: 1, chats: [] }), CONTEXT)).toEqual({
      chats: [],
      problems: [`This file was made by a newer version (format ${CHAT_FORMAT_VERSION + 1}).`],
    });
    expect(importChats(JSON.stringify({ format: 'something-else', version: 1 }), CONTEXT)).toEqual({ chats: [], problems: ['This is not a file of saved chats.'] });
    expect(importChats('{ not json', CONTEXT)).toEqual({ chats: [], problems: ['This file is not JSON.'] });
    expect(importChats('"just words"', CONTEXT)).toEqual({ chats: [], problems: ['This is not a file of saved chats.'] });
  });
});

describe('safe file names', () => {
  it.each([
    ['a/b:c*?"<>|\\d', 'md', 'a-b-c-d.md'],
    ['CON', 'json', 'chat-CON.json'],
    ['lpt9', 'md', 'chat-lpt9.md'],
    ['..', 'md', 'chat.md'],
    ['', 'json', 'chat.json'],
    ['  spaced   out  ', 'md', 'spaced-out.md'],
    ['tab\tand\nline', 'md', 'tab-and-line.md'],
    ['厨房 台面', 'json', '厨房-台面.json'],
    ['مطبخ جديد', 'md', 'مطبخ-جديد.md'],
    ['.hidden.', 'md', 'hidden.md'],
  ])('%j becomes a name every system accepts', (base, extension, expected) => {
    expect(safeFileName(base, extension)).toBe(expected);
  });

  it('cuts a long name to 60 letters without a dangling dash', () => {
    const name = safeFileName(`${'word '.repeat(30)}`, 'md');
    expect(Array.from(name.replace(/\.md$/, '')).length).toBeLessThanOrEqual(60);
    expect(name).toMatch(/^word(-word)*\.md$/);
    expect(Array.from(safeFileName('厨'.repeat(200), 'json').replace(/\.json$/, ''))).toHaveLength(60);
  });
});
