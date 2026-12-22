import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import type { ChatTransport } from '../keys/chat-transport';
import { clampName, nameFrom, titleFrom } from './chat-words';
import { createChatsStore } from './chats-store';

const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

const transport: ChatTransport = {
  async *send(messages) {
    const question = messages[messages.length - 1]?.content ?? '';
    const events: unknown[] = [
      { type: 'text', delta: `Answer to ${question}` },
      ...(question.includes('Crème') ? [{ type: 'turn', topic: 'paint finishes', question, language: 'fr', about: 'yes', note: { topic: 'paint finishes', question, answer: 'Said.', pages: [], at: 1 } }] : []),
      { type: 'done' },
    ];
    for (const event of events) {
      await wait(1);
      yield event as ChatEvent;
    }
  },
};

async function storeWith(questions: readonly (readonly string[])[], settings: Parameters<typeof createChatsStore>[1] = {}) {
  const store = createChatsStore(transport, { backend: 'memory', ...settings });
  await wait();
  const ids: string[] = [];
  for (const [at, chat] of questions.entries()) {
    ids.push(at === 0 ? store.getState().activeId! : store.getState().newChat());
    for (const text of chat) await store.getState().active!.getState().send({ text });
    await wait(30);
  }
  return { store, ids };
}

describe('names made from the first question', () => {
  it.each([
    ['How do I choose a kitchen worktop?', 'Choose kitchen', 'How do I choose a kitchen worktop'],
    ['Hello, can you help me with 2 wardrobes?', 'Wardrobes', 'Hello can you help me with 2 wardrobes'],
    ['如何选择厨房台面的材料', '如何选择', '如何选择厨房台面的材料'],
    ['キッチンのカウンターの選び方を教えてください', 'キッチンの', 'キッチンのカウンターの選び方を教えてください'],
    ['ครัวควรใช้ท็อปแบบไหนดี', 'ครัวควร', 'ครัวควรใช้ท็อปแบบไหนดี'],
    ['मुझे रसोई का काउंटर चुनना है', 'मुझे रसोई', 'मुझे रसोई का काउंटर चुनना है'],
    ['كيف أختار سطح المطبخ', 'كيف أختار', 'كيف أختار سطح المطبخ'],
  ])('%s', (question, name, title) => {
    expect(nameFrom(question)).toBe(name);
    expect(titleFrom(question)).toBe(title);
  });

  it.each([
    ['カウンターの高さ', 'a long vowel sign at the end of a word'],
    ['ラーメン屋のカウンター', 'a long vowel sign inside and at the end'],
    ['ｶｳﾝﾀｰの高さ', 'halfwidth kana with its long vowel sign'],
    ['人々の家', 'the sign that repeats a letter'],
    ['𠮷野家の店', 'a first letter outside the basic plane'],
    ['野𠮷の店', 'a last letter outside the basic plane'],
  ])('joins %s without spaces: %s', (question) => {
    expect(titleFrom(question)).toBe(question);
  });

  it.each([
    ['React コード', 'Latin then Japanese'],
    ['コード React', 'Japanese then Latin'],
    ['한국어 주방 설계', 'Korean'],
    ['Kitchen worktop height', 'Latin'],
    ['2024 年の台所', 'a number before Japanese'],
  ])('keeps the spaces of %s: %s', (question) => {
    expect(titleFrom(question)).toBe(question);
  });

  it('clamps a name to three words and 28 letters', () => {
    expect(clampName('Wardrobe doors and more words')).toBe('Wardrobe doors and');
    expect(clampName('  one  ')).toBe('One');
    expect(Array.from(clampName('extraordinarily overcomplicated wardrobes')).length).toBeLessThanOrEqual(28);
    expect(clampName('extraordinarily overcomplicated wardrobes')).toBe('Extraordinarily');
  });

  it('keeps the placeholder for a question of signs only', async () => {
    const { store } = await storeWith([['?? !! ...']], { newChatName: 'Untitled' });
    expect(store.getState().chats[0]).toMatchObject({ name: 'Untitled', title: '', messageCount: 2 });
    expect(nameFrom('?? !! ...')).toBe('');
  });
});

describe('search over the chats', () => {
  it('needs every word, looks in names, titles, topics and messages, in any script, without accents or case', async () => {
    const { store, ids } = await storeWith(
      [['Crème brûlée COLOURS for the Küche', 'unrelated marzipan second question'], ['如何选择厨房台面的材料'], ['plain tiles']],
      { keepLoaded: 1 },
    );
    const [french, chinese, tiles] = ids as [string, string, string];
    store.getState().rename(tiles, 'Zebra plans');
    await wait(60);
    const find = async (query: string): Promise<(string | undefined)[][]> =>
      (await store.getState().search(query)).map((hit) => [hit.chatId, hit.where, hit.excerpt]);

    expect(await find('creme BRULEE')).toEqual([[french, 'name', undefined]]);
    expect(await find('kuche colours')).toEqual([[french, 'name', undefined]]);
    expect(await find('PAINT finishes')).toEqual([[french, 'name', undefined]]);
    expect(await find('zebra')).toEqual([[tiles, 'name', undefined]]);
    expect(await find('ANSWER brulee')).toEqual([[french, 'message', 'Answer to Crème brûlée COLOURS for the Küche']]);
    expect(await find('台面')).toEqual([[chinese, 'name', undefined]]);
    expect(await find('answer 厨房台面')).toEqual([[chinese, 'message', 'Answer to 如何选择厨房台面的材料']]);
    expect(await find('brulee zebra')).toEqual([]);
    expect(await find('   ')).toEqual([]);
    expect(await find('marzipan')).toEqual([[french, 'message', 'unrelated marzipan second question']]);
  });

  it('does not find replaced or deleted messages', async () => {
    const { store, ids } = await storeWith([['first question', 'unrelated marzipan second question'], ['pistachio only here']], { undoMs: 60_000 });
    const [first, second] = ids as [string, string];
    await store.getState().open(first);
    const chat = store.getState().active!.getState();
    await chat.editQuestion(chat.messages[2]!.id, 'something else entirely');
    await wait(40);
    expect(await store.getState().search('marzipan')).toEqual([]);
    expect((await store.getState().search('entirely')).map((hit) => hit.chatId)).toEqual([first]);
    expect((await store.getState().search('pistachio')).map((hit) => hit.chatId)).toEqual([second]);
    store.getState().remove(second);
    await wait(40);
    expect(await store.getState().search('pistachio')).toEqual([]);
    store.getState().undoLast();
    await wait(40);
    expect((await store.getState().search('pistachio')).map((hit) => hit.chatId)).toEqual([second]);
  });

  it('stops at the limit', async () => {
    const { store } = await storeWith([['tile one'], ['tile two'], ['tile three'], ['tile four'], ['tile five']], { searchLimit: 2, keepLoaded: 1 });
    await wait(60);
    expect(await store.getState().search('tile')).toHaveLength(2);
    expect(await store.getState().search('tile', { limit: 4 })).toHaveLength(4);
    expect(await store.getState().search('answer tile', { limit: 3 })).toHaveLength(3);
    expect(await store.getState().search('answer tile', { limit: 50 })).toHaveLength(5);
  });
});
