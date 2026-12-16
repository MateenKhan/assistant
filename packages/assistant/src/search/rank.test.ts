import { describe, expect, it } from 'vitest';
import { editDistance, rankOne, rankSearch } from './rank';
import { segmentsOf } from './segments';
import { buildSearchIndex, searchEntries, TITLE_FIELD, type SearchEntry } from './search-entry';
import { cardsToEntries } from './cards-to-entries';

const NAMES = ['Drawer', 'Drawer runner', 'Add drawer', 'Shelf', 'Door hinge', 'Withdrawer note'];

function rank(query: string): string[] {
  return rankSearch(NAMES, query, (name) => [name]).map((hit) => hit.item);
}

function entry(id: string, title: string, extra: Partial<SearchEntry> = {}): SearchEntry {
  return { id, title, kind: 'tool', href: `#/${id}`, ...extra };
}

describe('tiers', () => {
  it('an exact title comes before a prefix, a prefix before a word inside, and that before a close spelling', () => {
    const order = rankSearch(['Drawer runner', 'Add drawer', 'Drawer', 'Drawre'], 'drawer', (name) => [name]);
    expect(order.map((hit) => [hit.item, hit.tier])).toEqual([
      ['Drawer', 'exact'],
      ['Drawer runner', 'prefix'],
      ['Add drawer', 'tokens'],
      ['Drawre', 'fuzzy'],
    ]);
  });

  it('every word of the query must be found, in any order', () => {
    expect(rank('runner drawer')).toEqual(['Drawer runner']);
    expect(rankOne(['Shelf'], 'shelf pin')).toBeNull();
  });

  it('a match at the start of a word beats one in the middle of a word', () => {
    expect(rank('drawer').indexOf('Add drawer')).toBeLessThan(rank('drawer').indexOf('Withdrawer note'));
  });

  it('a typo finds the word, and nonsense finds nothing', () => {
    expect(rank('drwer')[0]).toBe('Drawer');
    expect(rank('qqqq')).toEqual([]);
  });

  it('short words are never fuzzy, so three letters must be spelt right', () => {
    expect(rank('dor')).toEqual([]);
    expect(editDistance('drwer', 'drawer', 1)).toBe(1);
    expect(editDistance('hinge', 'hnige', 2)).toBe(1);
  });
});

describe('marked ranges', () => {
  it('cover exactly the matched letters', () => {
    const hit = rankOne(['Add drawer'], 'draw');
    expect(hit?.ranges).toEqual([{ field: 0, start: 4, end: 8 }]);
    expect(segmentsOf('Add drawer', hit!.ranges, 0)).toEqual([
      { text: 'Add ', hit: false },
      { text: 'draw', hit: true },
      { text: 'er', hit: false },
    ]);
  });

  it('cover the corrected word for a typo', () => {
    const hit = rankOne(['Drawer'], 'drwer');
    expect(segmentsOf('Drawer', hit!.ranges, 0)).toEqual([{ text: 'Drawer', hit: true }]);
  });
});

describe('app entries', () => {
  const entries = [
    entry('drawer', 'Drawer', { path: ['Left menu', 'Add', 'Drawer'] }),
    entry('shelf', 'Shelf', { synonyms: ['ledge'] }),
    entry('edge', 'Edge banding', { kind: 'word', detail: 'A thin strip glued on a cut board edge' }),
  ];
  const index = buildSearchIndex(entries);

  it('finds by synonym, and keeps the title as the field to mark', () => {
    const outcome = searchEntries(index, 'ledge', 8);
    expect(outcome.results[0]?.item.id).toBe('shelf');
    expect(outcome.results[0]?.ranges.some((range) => range.field === TITLE_FIELD)).toBe(false);
  });

  it('says which close spelling it used', () => {
    expect(searchEntries(index, 'drwer', 8).closeSpelling).toEqual({ asked: 'drwer', used: 'drawer' });
    expect(searchEntries(index, 'drawer', 8).closeSpelling).toBeNull();
  });

  it('caps the list but counts everything found', () => {
    const many = buildSearchIndex(Array.from({ length: 20 }, (_, at) => entry(`d${at}`, `Drawer ${at}`)));
    const outcome = searchEntries(many, 'drawer', 8);
    expect(outcome.results).toHaveLength(8);
    expect(outcome.total).toBe(20);
  });

  it('turns how-to cards into step entries with their own links', () => {
    const [card] = cardsToEntries(
      [{ id: 'add-door', title: 'Add a door', summary: 'Put a door on a bay', keywords: ['front'], steps: { desktop: [{ text: 'a' }], phone: [{ text: 'b' }] } }],
      (c) => `/help/${c.id}`,
    );
    expect(card).toEqual({ id: 'add-door', title: 'Add a door', kind: 'steps', href: '/help/add-door', keywords: ['front'], detail: 'Put a door on a bay' });
  });
});
