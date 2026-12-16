import { useEffect, useState } from 'react';
import type { MatchRange, Ranked } from './rank';

type RankedSearch = typeof import('./ranked-search');

let loaded: RankedSearch | null = null;

const rankedSearchLoaded: Promise<void> = import('./ranked-search').then((module) => {
  loaded = module;
});

function unranked<T>(items: readonly T[]): Ranked<T>[] {
  return items.map((item) => ({ item, tier: 'tokens', score: 0, ranges: [] }));
}

export function rankSearchWhenLoaded<T>(
  items: readonly T[],
  query: string,
  fieldsOf: (item: T) => readonly string[]
): Ranked<T>[] {
  if (!query.trim() || !loaded) return unranked(items);
  return loaded.rankSearch(items, query, fieldsOf);
}

export function HighlightWhenLoaded(
  props: Readonly<{ text: string; ranges: readonly MatchRange[]; field: number; markClass: string }>
): JSX.Element {
  if (props.ranges.length === 0 || !loaded) return <>{props.text}</>;
  const { Highlight } = loaded;
  return <Highlight {...props} />;
}

export function useRankSearchLoaded(): boolean {
  const [ready, setReady] = useState(loaded !== null);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void rankedSearchLoaded.then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [ready]);
  return ready;
}
