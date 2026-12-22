import type { CacheLifetime } from './cache-rows';
import type { HistoryRule } from './memory-settings';

export type CachePrices = { readTimes: number; minTokens: number; lifetimes: readonly CacheLifetime[] };

export type DecideState = {
  now: number;
  lastAnswerAt: number | null;
  topicChanged: boolean;
  leansOnLast: boolean;
  hasNotes: boolean;
  fixedTokens: number;
  turns: { count: number; tokens: number; lastExchangeTokens: number };
  notesTokens: number;
  cache: CachePrices | null;
  limits: { wholeTurns: number; turnsTokenLimit: number; hotMs: number };
};

export type HistoryWay = 'none' | 'turns' | 'notes';

export type Decision = {
  history: HistoryWay;
  lastExchange: boolean;
  turnsMark: CacheLifetime | null;
  cost: { turns: number | null; notes: number };
};

export type Decide = (state: DecideState) => Decision;

export type FixedMarkState = { fixedTokens: number; gapMs: number | null; cache: CachePrices | null };

function shortest(lifetimes: readonly CacheLifetime[]): CacheLifetime | null {
  return [...lifetimes].sort((a, b) => a.ms - b.ms)[0] ?? null;
}

function turnsCost(state: DecideState): { cost: number; mark: CacheLifetime | null } {
  const { turns, cache } = state;
  const lifetime = cache ? shortest(cache.lifetimes) : null;
  if (!cache || !lifetime || state.fixedTokens + turns.tokens < cache.minTokens) return { cost: turns.tokens, mark: null };
  const age = state.lastAnswerAt === null ? null : state.now - state.lastAnswerAt;
  const hot = age !== null && age >= 0 && age < lifetime.ms;
  const written = hot ? turns.lastExchangeTokens : turns.tokens;
  const read = hot ? turns.tokens - turns.lastExchangeTokens : 0;
  const marked = read * cache.readTimes + written * lifetime.writeTimes;
  return marked < turns.tokens || hot ? { cost: marked, mark: lifetime } : { cost: turns.tokens, mark: null };
}

export function decide(state: DecideState): Decision {
  const { turns, limits } = state;
  const notes = state.notesTokens + (state.leansOnLast ? turns.lastExchangeTokens : 0);
  if (turns.count === 0 && !state.hasNotes) return { history: 'none', lastExchange: false, turnsMark: null, cost: { turns: null, notes: 0 } };
  const sized = turns.tokens <= limits.turnsTokenLimit || turns.count === 1;
  const fits = turns.count > 0 && turns.count <= limits.wholeTurns && sized;
  const whole = fits && !state.topicChanged ? turnsCost(state) : null;
  const cost = { turns: whole?.cost ?? null, notes };
  if (!state.hasNotes && turns.count > 0 && !state.topicChanged) {
    const kept = whole ?? { mark: null };
    return { history: 'turns', lastExchange: false, turnsMark: kept.mark, cost };
  }
  if (whole && whole.cost < notes) return { history: 'turns', lastExchange: false, turnsMark: whole.mark, cost };
  if (state.notesTokens === 0 && !state.leansOnLast) return { history: 'none', lastExchange: false, turnsMark: null, cost };
  return { history: 'notes', lastExchange: state.leansOnLast && turns.count > 0, turnsMark: null, cost };
}

export function decideHotTurns(state: DecideState): Decision {
  const { turns } = state;
  const notes = state.notesTokens + (state.leansOnLast ? turns.lastExchangeTokens : 0);
  if (turns.count === 0 && !state.hasNotes) return { history: 'none', lastExchange: false, turnsMark: null, cost: { turns: null, notes: 0 } };
  const lifetime = state.cache ? shortest(state.cache.lifetimes) : null;
  const age = state.lastAnswerAt === null ? null : state.now - state.lastAnswerAt;
  const hot = age !== null && age >= 0 && age < (lifetime?.ms ?? state.limits.hotMs);
  const whole = turns.count > 0 && !state.topicChanged ? turnsCost(state) : null;
  const cost = { turns: whole?.cost ?? null, notes };
  if (whole && (hot || !state.hasNotes)) return { history: 'turns', lastExchange: false, turnsMark: whole.mark, cost };
  if (state.notesTokens === 0 && !state.leansOnLast) return { history: 'none', lastExchange: false, turnsMark: null, cost };
  return { history: 'notes', lastExchange: state.leansOnLast && turns.count > 0, turnsMark: null, cost };
}

export const HISTORY_RULES: Readonly<Record<HistoryRule, Decide>> = { cheapest: decide, 'hot-turns': decideHotTurns };

export function fixedMark(state: FixedMarkState): CacheLifetime | null {
  const { cache } = state;
  if (!cache || state.fixedTokens < cache.minTokens) return null;
  const sorted = [...cache.lifetimes].sort((a, b) => a.ms - b.ms);
  if (state.gapMs === null) return sorted[0] ?? null;
  let best: CacheLifetime | null = null;
  let bestCost = 1;
  for (const lifetime of sorted) {
    const cost = state.gapMs < lifetime.ms ? cache.readTimes : lifetime.writeTimes;
    if (cost < bestCost) {
      best = lifetime;
      bestCost = cost;
    }
  }
  return best;
}
