import { describe, expect, it } from 'vitest';

import { buildKnowledgeIndex } from './build-index';
import { cardToEntry, type KnowledgeEntry } from './entry';
import { createFakeEmbedder } from './fake-embedder';
import { createKnowledgeSearch } from './search';
import { TEST_CARDS } from './test-cards';

const GUIDE: KnowledgeEntry = { id: 'guide-hinges', kind: 'guide', title: 'Hinges', text: 'Soft close hinges stop a door from slamming shut.' };
const FAQ: KnowledgeEntry = {
  id: 'faq-delivery',
  kind: 'faq',
  title: 'Delivery time',
  text: 'Orders arrive within a week of payment.',
  keywords: ['courier', 'arrive'],
};
const ENTRIES: KnowledgeEntry[] = [GUIDE, FAQ, ...TEST_CARDS.map(cardToEntry)];

async function vectorsFor(entries: readonly KnowledgeEntry[]) {
  const embedder = createFakeEmbedder();
  const vectors = await embedder.embedDocuments(entries.map((entry) => `${entry.title}\n${entry.text}`));
  return new Map(entries.map((entry, at) => [entry.id, vectors[at]!]));
}

describe('search over mixed entries', () => {
  it('ranks entries with a vector by meaning', async () => {
    const vectors = await vectorsFor(ENTRIES);
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder() });
    const result = await search.search('soft close hinges for a door');
    expect(result.mode).toBe('meaning');
    expect(result.matches[0]?.entry.id).toBe('guide-hinges');
    expect(result.matches[0]?.card).toBeUndefined();
    const shelf = await search.search('add a shelf to the cupboard');
    expect(shelf.matches[0]?.entry.id).toBe('add-shelf');
    expect(shelf.matches[0]?.card?.id).toBe('add-shelf');
  });

  it('still finds an entry without a vector by its keywords', async () => {
    const vectors = await vectorsFor(ENTRIES.filter((entry) => entry.id !== 'faq-delivery'));
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder() });
    const byKeyword = await search.search('courier');
    expect(byKeyword.mode).toBe('meaning');
    expect(byKeyword.matches.map((match) => match.entry.id)).toEqual(['faq-delivery']);
    const byText = await search.search('payment');
    expect(byText.matches[0]?.entry.id).toBe('faq-delivery');
    const byMeaning = await search.search('soft close hinges');
    expect(byMeaning.matches[0]?.entry.id).toBe('guide-hinges');
  });

  it('reads the live vector map at query time', async () => {
    const vectors = new Map<string, ArrayLike<number>>();
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder() });
    const before = await search.search('soft close hinges for a door');
    expect(before.fallback).toBe('no_vectors');
    for (const [id, vector] of await vectorsFor(ENTRIES)) vectors.set(id, vector);
    const after = await search.search('soft close hinges for a door');
    expect(after.mode).toBe('meaning');
    expect(after.matches[0]?.entry.id).toBe('guide-hinges');
  });

  it('matches keywords on title, keywords and text when there is no embedder', async () => {
    const search = createKnowledgeSearch({ entries: ENTRIES });
    expect((await search.search('hinges')).matches[0]?.entry.id).toBe('guide-hinges');
    expect((await search.search('courier')).matches[0]?.entry.id).toBe('faq-delivery');
    expect((await search.search('slamming')).matches[0]?.entry.id).toBe('guide-hinges');
  });

  it('takes cards and entries together, cards from the index file', async () => {
    const knowledge = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder());
    const search = createKnowledgeSearch({ cards: TEST_CARDS, entries: [GUIDE], knowledge, embedder: createFakeEmbedder() });
    const shelf = await search.search('how do I add a shelf to the cupboard');
    expect(shelf.mode).toBe('meaning');
    expect(shelf.matches[0]?.card?.id).toBe('add-shelf');
    expect((await search.search('slamming')).matches[0]?.entry.id).toBe('guide-hinges');
  });

  it('gives each card match its entry as well', async () => {
    const knowledge = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder());
    const search = createKnowledgeSearch({ cards: TEST_CARDS, knowledge, embedder: createFakeEmbedder() });
    const result = await search.search('change the door colour finish');
    expect(result.matches[0]?.card.id).toBe('change-colour');
    expect(result.matches[0]?.entry).toMatchObject({ id: 'change-colour', kind: 'how-to' });
  });
});

describe('merged search by meaning and keywords', () => {
  it('finds an entry by its keywords even when its vector is far from the question', async () => {
    const vectors = await vectorsFor(ENTRIES);
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder() });
    const result = await search.search('courier');
    expect(result.mode).toBe('meaning');
    expect(result.matches.map((match) => match.entry.id)).toContain('faq-delivery');
  });

  it('gives each match its meaning and keyword scores and the best meaning score of all', async () => {
    const vectors = await vectorsFor(ENTRIES);
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder() });
    const result = await search.search('soft close hinges');
    const top = result.matches[0];
    expect(top?.entry.id).toBe('guide-hinges');
    expect(top?.meaningScore).toBeGreaterThan(0.35);
    expect(top?.keywordScore).toBeGreaterThan(0);
    expect(result.bestMeaning).toBeCloseTo(top?.meaningScore ?? 0);
  });

  it('reports the best meaning score even when every hit is under the floor', async () => {
    const vectors = await vectorsFor(ENTRIES);
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder(), settings: { minScore: 0.99 } });
    const result = await search.search('zzqq hinges');
    expect(result.bestMeaning).toBeGreaterThan(0);
    expect(result.bestMeaning).toBeLessThan(0.99);
  });

  it('ranks a row both searches agree on above a row only one of them found', async () => {
    const vectors = await vectorsFor(ENTRIES);
    const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder: createFakeEmbedder(), settings: { topK: 5 } });
    const result = await search.search('delivery courier arrive');
    expect(result.matches[0]?.entry.id).toBe('faq-delivery');
  });
});
