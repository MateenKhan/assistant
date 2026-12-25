import { describe, expect, it } from 'vitest';
import type { AnswerCard } from './answer-card';
import { cardLink, cardPicture } from './card-links';
import { checkCards, drawableCards } from './read-cards';

const FULL: AnswerCard = {
  id: 'wardrobe-2',
  kind: 'product',
  tone: 'good',
  tag: { key: 'tag.new' },
  title: 'Sliding wardrobe',
  trail: ['Bedroom', 'Wardrobes'],
  text: { key: 'wardrobe.text', values: { doors: 2, wood: 'teak' } },
  note: 'Fitting is extra.',
  picture: { src: '/pictures/wardrobe.webp', alt: 'A wardrobe' },
  price: { amount: 48500, currency: 'INR', was: 52000, per: 'per unit' },
  facts: [{ label: 'Width', value: '72 in' }],
  changes: [{ label: 'Width', before: '60 in', after: '72 in' }],
  steps: { desktop: ['Click'], phone: ['Tap'] },
  link: 'https://example.com/wardrobe',
  actions: [{ id: 'add', label: 'Add', icon: 'plus', main: true, data: { sku: 'W2' } }],
  data: { anything: [1, null] },
};

describe('checkCards', () => {
  it('accepts a card with every field, and one with only an id and a title', () => {
    expect(checkCards([FULL, { id: 'b', title: 'B' }])).toEqual([]);
  });

  it.each([
    ['no title', { id: 'a' }, 'card.title is missing'],
    ['an empty title', { id: 'a', title: ' ' }, 'card.title does not have the form it must have'],
    ['a misspelt field', { id: 'a', title: 'A', pirce: {} }, 'card.pirce is not a known field'],
    ['a tone nobody knows', { id: 'a', title: 'A', tone: 'red' }, 'card.tone must be one of ["plain","good","waiting","danger"]'],
    ['a price in words', { id: 'a', title: 'A', price: { amount: '500', currency: 'INR' } }, 'card.price.amount must be number'],
    ['a currency sign', { id: 'a', title: 'A', price: { amount: 500, currency: '₹' } }, 'card.price.currency does not have the form it must have'],
    ['steps for one device', { id: 'a', title: 'A', steps: { desktop: ['x'] } }, 'card.steps.phone is missing'],
    ['a text object without a key', { id: 'a', title: { text: 'A' } }, 'card.title.key is missing'],
    ['a script link', { id: 'a', title: 'A', link: 'javascript:alert(1)' }, 'card.link is not an address a card may open'],
    ['a script button', { id: 'a', title: 'A', actions: [{ id: 'x', label: 'X', link: 'javascript:alert(1)' }] }, 'card.actions.x.link is not an address a card may open'],
    ['a picture with a script', { id: 'a', title: 'A', picture: { src: 'data:image/svg+xml;base64,AAAA' } }, 'card.picture.src is not a picture a card may show'],
  ])('says what is wrong with %s', (_name, card, problem) => {
    expect(checkCards([card])).toContainEqual({ id: 'a', problem });
  });

  it('names a card with no id by its place, and an id used twice', () => {
    expect(checkCards([{ title: 'A' }])).toContainEqual({ id: '#0', problem: 'card.id is missing' });
    expect(checkCards([{ id: 'a', title: 'A' }, { id: 'a', title: 'B' }])).toEqual([{ id: 'a', problem: 'card.id is used by more than one card' }]);
    expect(checkCards({ id: 'a' })).toEqual([{ id: '(cards)', problem: 'cards must be a list' }]);
  });
});

describe('drawableCards', () => {
  it('keeps good cards, ignores a field from a newer version and leaves out broken and repeated ones', () => {
    const newer = { id: 'n', title: 'Newer', sparkle: true, picture: { src: '/a.png', focus: 'top' } };
    expect(drawableCards([FULL, newer, { id: 'x' }, null, 'card', { id: 'n', title: 'Again' }]).map((card) => card.id)).toEqual(['wardrobe-2', 'n']);
  });

  it('gives no cards for anything that is not a list', () => {
    for (const value of [undefined, null, {}, 'cards', 3]) expect(drawableCards(value)).toEqual([]);
  });
});

describe('addresses in a card', () => {
  it.each([
    ['/explore/?a=1#top', '/explore/?a=1#top'],
    ['https://example.com/x', 'https://example.com/x'],
    ['mailto:help@example.com', 'mailto:help@example.com'],
    ['tel:+911234567890', 'tel:+911234567890'],
    ['//example.com/x', 'https://example.com/x'],
    ['javascript:alert(1)', null],
    ['JaVaScRiPt:alert(1)', null],
    ['\u0001javascript:alert(1)', null],
    ['data:text/html,<script>1</script>', null],
    ['vbscript:x', null],
    ['explore', null],
    ['', null],
    [undefined, null],
  ])('opens %s as %s', (given, wanted) => {
    expect(cardLink(given)).toBe(wanted);
  });

  it.each([
    ['/pictures/a.webp', '/pictures/a.webp'],
    ['https://example.com/a.png', 'https://example.com/a.png'],
    ['data:image/png;base64,AAAA', 'data:image/png;base64,AAAA'],
    ['data:image/svg+xml;base64,AAAA', null],
    ['data:text/html;base64,AAAA', null],
    ['javascript:alert(1)', null],
    ['mailto:a@example.com', null],
  ])('shows the picture %s as %s', (given, wanted) => {
    expect(cardPicture(given)).toBe(wanted);
  });
});
