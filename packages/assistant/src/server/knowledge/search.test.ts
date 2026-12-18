import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAiSdkEmbedder } from './ai-sdk-embedder';
import { buildKnowledgeIndex } from './build-index';
import type { Embedder } from './embedder';
import { createFakeEmbedder } from './fake-embedder';
import { createKnowledgeSearch } from './search';
import { TEST_CARDS } from './test-cards';

async function searchWith(embedder: Embedder | undefined, settings = {}) {
  const knowledge = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder());
  return createKnowledgeSearch({ cards: TEST_CARDS, knowledge, embedder, settings });
}

function failingEmbedder(): Embedder {
  return {
    model: 'fake-words-256',
    embedDocuments: () => Promise.reject(new Error('network down')),
    embedQuery: () => Promise.reject(new Error('network down')),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('knowledge search by meaning', () => {
  it('returns the card that answers the question first', async () => {
    const search = await searchWith(createFakeEmbedder());
    const shelf = await search.search('how do I add a shelf to the cupboard');
    expect(shelf.mode).toBe('meaning');
    expect(shelf.matches[0]?.card.id).toBe('add-shelf');
    const colour = await search.search('change the door colour finish');
    expect(colour.matches[0]?.card.id).toBe('change-colour');
  });

  it('sorts matches by score, best first, and keeps at most topK', async () => {
    const search = await searchWith(createFakeEmbedder(), { minScore: 0, relativeFloor: 0, topK: 2 });
    const result = await search.search('add a shelf and change the colour');
    expect(result.matches).toHaveLength(2);
    const scores = result.matches.map((match) => match.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('drops every hit under the absolute floor and says no_match', async () => {
    const search = await searchWith(createFakeEmbedder(), { minScore: 0.35 });
    const result = await search.search('weather forecast tomorrow');
    expect(result).toEqual({ mode: 'meaning', matches: [], reason: 'no_match', bestMeaning: expect.any(Number) });
    const strict = await searchWith(createFakeEmbedder(), { minScore: 0.99 });
    const found = await strict.search('add a shelf');
    expect(found.matches.length).toBeGreaterThan(0);
    for (const match of found.matches) expect(match.meaningScore).toBeUndefined();
  });

  it('drops hits below the relative floor of the best hit', async () => {
    const loose = await searchWith(createFakeEmbedder(), { minScore: 0, relativeFloor: 0 });
    const all = await loose.search('add a shelf');
    expect(all.matches.length).toBeGreaterThan(1);
    const best = all.bestMeaning ?? 0;
    const floored = await searchWith(createFakeEmbedder(), { minScore: 0, relativeFloor: 0.6 });
    const kept = await floored.search('add a shelf');
    const byMeaning = (matches: typeof kept.matches) => matches.filter((match) => match.meaningScore !== undefined);
    expect(byMeaning(kept.matches).length).toBeLessThan(byMeaning(all.matches).length);
    for (const match of byMeaning(kept.matches)) expect(match.meaningScore).toBeGreaterThanOrEqual(best * 0.6);
  });
});

describe('keyword fallback', () => {
  it('falls back to keywords and says so when embedding the query throws', async () => {
    const search = await searchWith(failingEmbedder());
    const result = await search.search('export the design to a file');
    expect(result.mode).toBe('keyword');
    expect(result.fallback).toBe('embed_failed');
    expect(result.matches[0]?.card.id).toBe('export-design');
  });

  it('falls back to keywords when no key is set', async () => {
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');
    const embedder = createAiSdkEmbedder({ provider: 'google' });
    expect(embedder).toBeUndefined();
    const search = await searchWith(embedder);
    const result = await search.search('paint colour');
    expect(result.mode).toBe('keyword');
    expect(result.fallback).toBe('no_key');
    expect(result.matches[0]?.card.id).toBe('change-colour');
  });

  it('gives no_match in keyword mode when nothing is close', async () => {
    const search = await searchWith(undefined);
    expect(await search.search('weather forecast')).toEqual({ mode: 'keyword', matches: [], reason: 'no_match', fallback: 'no_key' });
  });
});
