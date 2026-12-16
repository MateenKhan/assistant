import { describe, expect, it } from 'vitest';

import { cardEmbeddingText } from './card-text';
import { cardToEntry, validateEntries } from './entry';
import { TEST_CARDS } from './test-cards';

const GUIDE = { id: 'guide-doors', kind: 'guide', title: 'Doors', text: 'Doors hang on hinges.' };
const FAQ = { id: 'faq-delivery', kind: 'faq', title: 'Delivery', text: 'We deliver in a week.', link: '/faq#delivery', keywords: ['ship'] };

describe('knowledge entries', () => {
  it('turns a card into a how-to entry that keeps the card', () => {
    const card = TEST_CARDS[0]!;
    const entry = cardToEntry(card);
    expect(entry).toMatchObject({ id: card.id, kind: 'how-to', title: card.title, text: cardEmbeddingText(card), card });
    expect(entry.keywords).toEqual(card.keywords);
  });

  it('accepts guide sections, FAQ answers and how-to cards together', () => {
    const raw = [GUIDE, FAQ, cardToEntry(TEST_CARDS[1]!)];
    const { entries, problems } = validateEntries(raw);
    expect(problems).toEqual([]);
    expect(entries.map((entry) => entry.id)).toEqual(['guide-doors', 'faq-delivery', 'change-colour']);
  });

  it('names every missing or empty field', () => {
    const { entries, problems } = validateEntries([{ id: 'a', kind: '', title: ' ', text: 3 }, 'nope', { title: 'x' }]);
    expect(entries).toEqual([]);
    expect(problems).toEqual(
      expect.arrayContaining([
        { id: 'a', field: 'kind', message: 'must be a non-empty string' },
        { id: 'a', field: 'title', message: 'must be a non-empty string' },
        { id: 'a', field: 'text', message: 'must be a non-empty string' },
        { id: '#1', field: 'entry', message: 'must be an object' },
        { id: '#2', field: 'id', message: 'must be a non-empty string' },
      ]),
    );
    expect(problems).toHaveLength(5);
  });

  it('checks optional link and keywords when given', () => {
    const { problems } = validateEntries([{ ...GUIDE, link: '', keywords: ['ok', ''] }]);
    expect(problems.map((problem) => problem.field)).toEqual(['link', 'keywords']);
  });

  it('refuses an id used twice', () => {
    const { problems } = validateEntries([GUIDE, { ...FAQ, id: GUIDE.id }]);
    expect(problems).toEqual([{ id: 'guide-doors', field: 'id', message: 'is used by more than one entry' }]);
  });

  it('runs the card checks on an attached card', () => {
    const broken = { ...TEST_CARDS[2]!, summary: '', steps: { desktop: [], phone: [{ text: 'go' }] } };
    const { entries, problems } = validateEntries([{ ...GUIDE, id: 'export-design', card: broken }]);
    expect(entries).toEqual([]);
    expect(problems).toEqual([
      { id: 'export-design', field: 'card.summary', message: 'must be a non-empty string' },
      { id: 'export-design', field: 'card.steps.desktop', message: 'must be a non-empty list of steps' },
    ]);
  });

  it('says the file is wrong when it is not a list', () => {
    expect(validateEntries({}).problems).toEqual([{ id: '(file)', field: 'entries', message: 'must be a list of entries' }]);
  });
});
