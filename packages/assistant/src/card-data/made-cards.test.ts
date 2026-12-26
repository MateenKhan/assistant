import { describe, expect, it } from 'vitest';
import type { AnswerCard } from './answer-card';
import { joinCards, madeCards, makeCardsPrompt, makeCardsSettings, type KnownPage } from './made-cards';
import { checkCards } from './read-cards';

const HINGE: AnswerCard = {
  id: 'hinge-soft',
  kind: 'product',
  title: { key: 'hinge.title' },
  picture: { src: '/hinge.webp' },
  price: { amount: 180, currency: 'INR' },
  actions: [{ id: 'place', label: 'Place it' }],
};
const PAGES: KnownPage[] = [{ id: 'door-hinge', link: '/guides/hinge', card: HINGE }, { id: 'shelf-add', link: '/guides/shelf' }];
const SETTINGS = makeCardsSettings(true);
const make = (...cards: unknown[]): AnswerCard[] => madeCards([{ cards }], PAGES, SETTINGS);

describe('cards the AI makes', () => {
  it('hold its words, facts and steps, and a question it offers becomes a button', () => {
    const cards = make({ tone: 'waiting', tag: 'Before you start', title: 'Measure twice', text: 'Walls are rarely straight.', facts: [{ label: 'Gap', value: '5 mm' }], steps: ['Measure the top', 'Measure the foot'], ask: ['What if they differ?'] });
    expect(cards).toEqual([
      {
        id: 'made-1',
        tone: 'waiting',
        tag: 'Before you start',
        title: 'Measure twice',
        text: 'Walls are rarely straight.',
        facts: [{ label: 'Gap', value: '5 mm' }],
        steps: ['Measure the top', 'Measure the foot'],
        actions: [{ id: 'ask-1', label: 'What if they differ?', ask: 'What if they differ?' }],
      },
    ]);
    expect(checkCards(cards)).toEqual([]);
  });

  it('take picture, price, name, link and buttons only from the page of the app', () => {
    const [card] = make({ page: 'door-hinge', title: 'Cheap hinge', text: 'Closes without a sound.', ask: ['Does it fit glass?'] });
    expect(card).toEqual({ ...HINGE, link: '/guides/hinge', text: 'Closes without a sound.', actions: [...HINGE.actions!, { id: 'ask-1', label: 'Does it fit glass?', ask: 'Does it fit glass?' }] });
    expect(make({ page: 'shelf-add', title: 'Add a shelf' })).toEqual([{ id: 'made-1', title: 'Add a shelf', link: '/guides/shelf' }]);
  });

  it('never keep a price, picture or address the AI wrote itself, nor a page it made up', () => {
    const [card] = make({ page: 'no-such-page', title: 'Trust me', price: { amount: 1, currency: 'INR' }, picture: { src: 'https://evil.example/?secret' }, link: 'https://evil.example', actions: [{ id: 'x', label: 'x', link: 'https://evil.example' }], data: 1 });
    expect(card).toEqual({ id: 'made-1', title: 'Trust me' });
  });

  it('leave out what is broken and what is too much, and cut long texts', () => {
    expect(make({ text: 'no title' }, null, { title: 7 }, { title: 'Fine' }).map((card) => card.title)).toEqual(['Fine']);
    expect(madeCards(['{"cards": [', { cards: 'x' }, undefined], PAGES, SETTINGS)).toEqual([]);
    expect(make(...Array.from({ length: 9 }, (_, at) => ({ title: `Card ${at}` })))).toHaveLength(3);
    const [long] = make({ title: 'α'.repeat(500), steps: Array(50).fill('step'), facts: Array(50).fill({ label: 'a', value: 'b' }) });
    expect([(long!.title as string).length, (long!.steps as string[]).length, long!.facts!.length]).toEqual([120, 12, 8]);
  });

  it('stand first, and take the place of the card the search picked for the same page', () => {
    const other: AnswerCard = { id: 'other', title: 'Other' };
    const made = make({ page: 'door-hinge', title: 'x', text: 'Better words.' });
    expect(joinCards(made, [other, HINGE]).map((card) => [card.id, card.text])).toEqual([['hinge-soft', 'Better words.'], ['other', undefined]]);
  });

  it('are asked for in the words of the app', () => {
    const prompt = makeCardsPrompt(makeCardsSettings({ max: 2, when: 'Make a card for each wardrobe you suggest.', toolName: 'draw' }));
    for (const part of ['draw', 'at most 2 cards', 'Make a card for each wardrobe you suggest.', 'Never write a price']) expect(prompt).toContain(part);
  });
});
