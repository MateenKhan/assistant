import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerCard } from '../card-data/answer-card';
import type { LanguageFile } from '../language/language-file';
import { CardList, type CardListProps } from './CardList';
import type { CardReply } from './card-press';
import hindi from './languages/hi.json';

const HINDI = hindi as LanguageFile;

const SHELF: AnswerCard = {
  id: 'shelf',
  kind: 'how-to',
  title: 'Add a shelf',
  trail: ['Objects', 'Shelves'],
  steps: { desktop: ['Click the bay', 'Press plus'], phone: ['Tap the bay'] },
  actions: [
    { id: 'show', label: 'Show me', icon: 'show-me', main: true },
    { id: 'more', label: 'Ask about shelves', ask: 'How thick is a shelf?' },
  ],
};

const WARDROBE: AnswerCard = {
  id: 'wardrobe',
  kind: 'product',
  title: 'Sliding wardrobe',
  link: '/wardrobes/sliding',
  picture: { src: '/pictures/wardrobe.webp', alt: 'A white wardrobe' },
  price: { amount: 48500, currency: 'INR', was: 52000 },
  facts: [{ label: 'Width', value: '72 in' }],
};

let host: HTMLDivElement;
let root: Root;

const find = (id: string): HTMLElement | null => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

const draw = (props: CardListProps): void => act(() => root.render(<CardList device="desktop" {...props} />));

const press = async (id: string): Promise<void> => {
  await act(async () => {
    must(id).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('what a card shows', () => {
  it('draws only the parts the card has, and nothing at all for no cards', () => {
    draw({ cards: [WARDROBE] });
    expect(must('card-wardrobe-title').textContent).toBe('Sliding wardrobe');
    expect(must('card-wardrobe-price').textContent).toContain('48,500');
    expect(must('card-wardrobe-facts').textContent).toBe('Width72 in');
    expect(find('card-wardrobe-steps')).toBeNull();
    expect(find('card-wardrobe-note')).toBeNull();
    draw({ cards: [] });
    expect(host.innerHTML).toBe('');
    draw({ cards: [{ id: 'broken' }] });
    expect(host.innerHTML).toBe('');
  });

  it('draws the parts the settings name, in their order', () => {
    draw({ cards: [WARDROBE], settings: { parts: ['price', 'title'] } });
    const body = host.querySelector('.assistant-card-body')!;
    expect([...body.children].map((child) => child.getAttribute('data-testid'))).toEqual(['card-wardrobe-price', 'card-wardrobe-title']);
    expect(find('card-wardrobe-picture')).toBeNull();
  });

  it('shows the steps for the device in use', () => {
    draw({ cards: [SHELF], device: 'phone' });
    expect([...must('card-shelf-steps').children].map((step) => step.textContent)).toEqual(['Tap the bay']);
    draw({ cards: [SHELF], device: 'desktop' });
    expect(must('card-shelf-steps').children).toHaveLength(2);
    expect(must('card-shelf-fold').textContent).toBe('2 steps');
  });

  it('opens a title link in a new tab, and never a script', () => {
    draw({ cards: [WARDROBE, { id: 'bad', title: 'Bad', link: 'javascript:alert(1)' }] });
    expect(must('card-wardrobe-link').getAttribute('href')).toBe('/wardrobes/sliding');
    expect(must('card-wardrobe-link').getAttribute('target')).toBe('_blank');
    expect(must('card-wardrobe-link').getAttribute('rel')).toBe('noopener noreferrer');
    expect(find('card-bad-link')).toBeNull();
    draw({ cards: [WARDROBE], settings: { linksOpen: 'same-tab' } });
    expect(must('card-wardrobe-link').hasAttribute('target')).toBe(false);
  });

  it('shows a mark in place of a picture that does not load', () => {
    draw({ cards: [WARDROBE] });
    const picture = must('card-wardrobe-picture');
    expect(picture.querySelector('img')?.getAttribute('alt')).toBe('A white wardrobe');
    act(() => void picture.querySelector('img')!.dispatchEvent(new Event('error')));
    expect(picture.querySelector('img')).toBeNull();
    expect(picture.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('A white wardrobe');
  });

  it('shows a few cards first and the rest on a press', async () => {
    const many = Array.from({ length: 6 }, (_, index) => ({ id: `c${index}`, title: `Card ${index}` }));
    draw({ cards: many });
    expect(host.querySelectorAll('article')).toHaveLength(4);
    expect(must('answer-cards-count').textContent).toBe('4 of 6 cards');
    expect(must('answer-cards-all').getAttribute('aria-label')).toBe('Show all 6 cards');
    await press('answer-cards-all');
    expect(host.querySelectorAll('article')).toHaveLength(6);
    expect(find('answer-cards-all')).toBeNull();
  });

  it('lets the app draw its own kind of card', () => {
    draw({ cards: [WARDROBE, SHELF], kinds: { product: ({ card }) => <b data-testid="own">{card.id}</b> } });
    expect(must('own').textContent).toBe('wardrobe');
    expect(must('card-shelf-title')).toBeTruthy();
  });
});

describe('the language of a card', () => {
  const APP: LanguageFile = { version: 1, language: 'ur', strings: { 'shelf.title': 'شیلف لگائیں {place}' } };

  it('is English until the app gives a language file, and then the whole card changes', () => {
    draw({ cards: [{ ...SHELF, tone: 'waiting' }] });
    expect(must('answer-cards').hasAttribute('lang')).toBe(false);
    expect(must('card-shelf-tag').textContent).toBe('Take care');
    draw({ cards: [{ ...SHELF, tone: 'waiting' }], languages: [HINDI] });
    expect(must('answer-cards').getAttribute('lang')).toBe('hi');
    expect(must('card-shelf-tag').textContent).toBe('ध्यान दें');
    expect(must('card-shelf-fold').textContent).toBe('2 चरण');
  });

  it('takes the text of a card from the file of the app, and runs from right to left', () => {
    draw({ cards: [{ id: 'k', title: { key: 'shelf.title', values: { place: 'A' } } }], languages: [APP] });
    expect(must('card-k-title').textContent).toBe('شیلف لگائیں A');
    expect(must('answer-cards').getAttribute('dir')).toBe('rtl');
  });
});

describe('the buttons of a card', () => {
  it('offers only buttons that do something, icon-only and named with the title', () => {
    draw({ cards: [SHELF] });
    expect(host.querySelectorAll('button')).toHaveLength(0);
    draw({ cards: [SHELF], onPress: () => undefined });
    expect(must('card-shelf-show').getAttribute('aria-label')).toBe('Show me: Add a shelf');
    expect(must('card-shelf-show').textContent).toBe('');
    expect(find('card-shelf-more')).toBeNull();
  });

  it('asks a question in the chat', async () => {
    const onAsk = vi.fn();
    draw({ cards: [SHELF], onAsk });
    await press('card-shelf-more');
    expect(onAsk).toHaveBeenCalledExactlyOnceWith('How thick is a shelf?');
  });

  it('hands the card and the button to the app, shows its reply and then offers Undo', async () => {
    const onPress = vi.fn((_card: AnswerCard, action: { id: string }): CardReply =>
      action.id === 'show' ? { text: 'Shelf added', tone: 'good', actions: [{ id: 'undo', label: 'Undo', icon: 'undo' }] } : { text: 'Taken back', actions: [] },
    );
    draw({ cards: [SHELF], onPress });
    await press('card-shelf-show');
    expect(onPress).toHaveBeenLastCalledWith(SHELF, SHELF.actions![0]);
    expect(must('card-shelf-status').textContent).toBe('Shelf added');
    expect(must('card-shelf-status').getAttribute('role')).toBe('status');
    expect(find('card-shelf-show')).toBeNull();
    await press('card-shelf-undo');
    expect(must('card-shelf-status').textContent).toBe('Taken back');
    expect(host.querySelectorAll('button')).toHaveLength(0);
  });

  it('takes one press at a time while the app works', async () => {
    let finish: (reply: CardReply) => void = () => undefined;
    const onPress = vi.fn(() => new Promise<CardReply>((resolve) => (finish = resolve)));
    draw({ cards: [SHELF], onPress });
    await press('card-shelf-show');
    expect(must('card-shelf').getAttribute('aria-busy')).toBe('true');
    expect(must('card-shelf-show').getAttribute('aria-disabled')).toBe('true');
    await press('card-shelf-show');
    expect(onPress).toHaveBeenCalledTimes(1);
    await act(async () => finish({ text: 'Opened' }));
    expect(must('card-shelf').hasAttribute('aria-busy')).toBe(false);
    expect(must('card-shelf-status').textContent).toBe('Opened');
  });

  it('says so when the app fails, and can be pressed again', async () => {
    const onPress = vi.fn().mockRejectedValueOnce(new Error('secret detail')).mockResolvedValueOnce({ text: 'Opened' });
    draw({ cards: [SHELF], onPress });
    await press('card-shelf-show');
    expect(must('card-shelf-status').textContent).toBe('That did not work. Try again.');
    expect(host.textContent).not.toContain('secret detail');
    await press('card-shelf-show');
    expect(must('card-shelf-status').textContent).toBe('Opened');
  });

  it('asks which one, and hands the choice to the app', async () => {
    const onPress = vi.fn((_card: AnswerCard, action: { id: string; data?: unknown }): CardReply =>
      action.id === 'show' ? { text: 'Which wardrobe?', choices: [{ id: 'w1', label: 'Bedroom', data: 1 }, { id: 'w2', label: 'Hall', data: 2 }] } : { text: `Opened ${String(action.data)}` },
    );
    draw({ cards: [SHELF], onPress });
    await press('card-shelf-show');
    expect(must('card-shelf-choices').children).toHaveLength(2);
    expect(must('card-shelf-choice-w2').getAttribute('aria-label')).toBe('Choose Hall');
    await press('card-shelf-choice-w2');
    expect(must('card-shelf-status').textContent).toBe('Opened 2');
    expect(find('card-shelf-choices')).toBeNull();
  });

  it('keeps the keyboard in the card when the pressed button goes away', async () => {
    draw({ cards: [SHELF], onPress: () => ({ text: 'Done', actions: [] }) });
    act(() => must('card-shelf-show').focus());
    await press('card-shelf-show');
    expect(document.activeElement).toBe(must('card-shelf'));
  });
});
