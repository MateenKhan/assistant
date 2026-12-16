export type MatchTier = 'exact' | 'prefix' | 'tokens' | 'fuzzy';

export type MatchRange = { field: number; start: number; end: number };

export type Ranked<T> = {
  item: T;
  tier: MatchTier;
  score: number;
  ranges: MatchRange[];
};

const TIER_ORDER: Record<MatchTier, number> = { exact: 0, prefix: 1, tokens: 2, fuzzy: 3 };

const MID_WORD_PENALTY = 40;
const FIELD_PENALTY = 50;
const EDIT_PENALTY = 100;
const POSITION_CAP = 30;
const FUZZY_FROM_LETTERS = 4;
const ONE_EDIT_BELOW_LETTERS = 8;

export type SearchOptions = { readonly fuzzyFromLetters?: number };

export function tokensOf(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function editsAllowed(token: string, fuzzyFromLetters: number = FUZZY_FROM_LETTERS): number {
  if (token.length < fuzzyFromLetters) return 0;
  return token.length < ONE_EDIT_BELOW_LETTERS ? 1 : 2;
}

function isTransposition(a: string, b: string, i: number, j: number): boolean {
  return i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
}

function editRow(a: string, b: string, i: number, prev: number[], prev2: number[]): number[] {
  const row: number[] = [i];
  for (let j = 1; j <= b.length; j += 1) {
    const same = a[i - 1] === b[j - 1];
    let cost = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (same ? 0 : 1));
    if (isTransposition(a, b, i, j)) cost = Math.min(cost, prev2[j - 2]! + 1);
    row.push(cost);
  }
  return row;
}

function rowMinimum(row: number[]): number {
  let best = row[0]!;
  for (let j = 1; j < row.length; j += 1) if (row[j]! < best) best = row[j]!;
  return best;
}

export function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let prev2: number[] = [];
  let prev: number[] = [];
  for (let j = 0; j <= b.length; j += 1) prev.push(j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = editRow(a, b, i, prev, prev2);
    if (rowMinimum(row) > limit) return limit + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length]!;
}

type Hit = { field: number; start: number; end: number; edits: number; midWord: boolean };

function isWordChar(c: string | undefined): boolean {
  return c !== undefined && /[a-z0-9]/.test(c);
}

function literalHit(fields: readonly string[], token: string): Hit | null {
  let fallback: Hit | null = null;
  for (let f = 0; f < fields.length; f += 1) {
    const text = fields[f]!;
    let at = text.indexOf(token);
    while (at !== -1) {
      const midWord = isWordChar(text[at - 1]);
      const hit = { field: f, start: at, end: at + token.length, edits: 0, midWord };
      if (!midWord) return hit;
      fallback ??= hit;
      at = text.indexOf(token, at + 1);
    }
  }
  return fallback;
}

function bestLenMatch(token: string, word: string, allowed: number): { end: number; edits: number } | null {
  let best: { end: number; edits: number } | null = null;
  for (let len = token.length - allowed; len <= token.length + allowed; len += 1) {
    if (len < 1 || len > word.length) continue;
    const edits = editDistance(token, word.slice(0, len), allowed);
    if (edits > allowed) continue;
    if (!best || edits < best.edits) best = { end: len, edits };
  }
  return best;
}

function fuzzyHit(fields: readonly string[], token: string, fuzzyFromLetters: number): Hit | null {
  const allowed = editsAllowed(token, fuzzyFromLetters);
  if (allowed === 0) return null;
  let best: Hit | null = null;
  for (let f = 0; f < fields.length; f += 1) {
    const text = fields[f]!;
    const words = /[a-z0-9]+/g;
    let m: RegExpExecArray | null;
    while ((m = words.exec(text)) !== null) {
      const word = m[0];
      if (word.length < token.length - allowed) continue;
      const lenMatch = bestLenMatch(token, word, allowed);
      if (lenMatch && (!best || lenMatch.edits < best.edits)) {
        best = { field: f, start: m.index, end: m.index + lenMatch.end, edits: lenMatch.edits, midWord: false };
      }
    }
  }
  return best;
}

export type PreparedQuery = { readonly text: string; readonly tokens: readonly string[]; readonly fuzzyFromLetters: number };

export function prepareQuery(query: string, options: SearchOptions = {}): PreparedQuery {
  const text = query.trim().toLowerCase();
  return { text, tokens: tokensOf(text), fuzzyFromLetters: options.fuzzyFromLetters ?? FUZZY_FROM_LETTERS };
}

export function rankOne(fields: readonly string[], query: string, options: SearchOptions = {}): Omit<Ranked<never>, 'item'> | null {
  return rankLowered(
    fields.map((f) => f.toLowerCase()),
    prepareQuery(query, options),
  );
}

export function rankLowered(lowered: readonly string[], query: PreparedQuery): Omit<Ranked<never>, 'item'> | null {
  const q = query.text;
  if (!q) return { tier: 'tokens', score: 0, ranges: [] };
  const hits: Hit[] = [];
  let tier: MatchTier = 'tokens';
  let edits = 0;
  for (const token of query.tokens) {
    const hit = literalHit(lowered, token) ?? fuzzyHit(lowered, token, query.fuzzyFromLetters);
    if (!hit) return null;
    if (hit.edits > 0) tier = 'fuzzy';
    edits += hit.edits;
    hits.push(hit);
  }
  if (tier !== 'fuzzy') {
    if (lowered.some((f) => f.trim() === q)) tier = 'exact';
    else if (lowered.some((f) => f.startsWith(q))) tier = 'prefix';
  }
  const midWords = hits.filter((h) => h.midWord).length;
  const first = Math.min(...hits.map((h) => h.start));
  const field = Math.min(...hits.map((h) => h.field));
  const penalty =
    TIER_ORDER[tier] * 1000 + edits * EDIT_PENALTY + midWords * MID_WORD_PENALTY + field * FIELD_PENALTY + Math.min(first, POSITION_CAP);
  return {
    tier,
    score: 4000 - penalty,
    ranges: hits.map(({ field, start, end }) => ({ field, start, end })),
  };
}

export function rankSearch<T>(
  items: readonly T[],
  query: string,
  fieldsOf: (item: T) => readonly string[],
  options: SearchOptions = {},
): Ranked<T>[] {
  const prepared = prepareQuery(query, options);
  const ranked: Array<Ranked<T> & { index: number }> = [];
  items.forEach((item, index) => {
    const r = rankLowered(
      fieldsOf(item).map((f) => f.toLowerCase()),
      prepared,
    );
    if (r) ranked.push({ item, index, ...r });
  });
  if (query.trim()) ranked.sort((a, b) => b.score - a.score || a.index - b.index);
  return ranked.map(({ item, tier, score, ranges }) => ({ item, tier, score, ranges }));
}
