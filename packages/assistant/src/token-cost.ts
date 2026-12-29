export type ModelPrice = { in: number; out: number; cacheRead?: number; cacheWrite?: number };

export function tokenCost(tokens: { in: number; out: number; cacheRead?: number | null; cacheWrite?: number | null }, price: ModelPrice, perTokens: number) {
  const read = tokens.cacheRead ?? 0;
  const written = tokens.cacheWrite ?? 0;
  const fresh = Math.max(0, tokens.in - read - written);
  const total = fresh * price.in + read * (price.cacheRead ?? price.in) + written * (price.cacheWrite ?? price.in) + tokens.out * price.out;
  return total / perTokens;
}
