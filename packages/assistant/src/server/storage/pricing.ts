import type { StorageLimits } from './config';

function invalid(): never {
  throw new Error('Invalid ASSISTANT_STORAGE_PRICING');
}

export function storagePrices(input: string | undefined) {
  if (!input?.trim()) return null;
  let values: unknown;
  try { values = JSON.parse(input); } catch { return invalid(); }
  if (!values || typeof values !== 'object' || Array.isArray(values)) invalid();
  const fields = new Map<string, unknown>(Object.entries(values));
  const currency = fields.get('currency');
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) invalid();
  function number(field: string) {
    const n = fields.get(field);
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) invalid();
    return n;
  }
  return {
    currency,
    freeGB: number('freeGB'), freeUploads: number('freeUploads'), freeReads: number('freeReads'),
    gbMonth: number('gbMonth'), millionUploads: number('millionUploads'), millionReads: number('millionReads'),
  };
}

// A full month at the current size, plus counted requests so far. This is not a supplier invoice.
export function estimatedCost(prices: NonNullable<ReturnType<typeof storagePrices>>, used: StorageLimits) {
  const storage = Math.ceil(Math.max(0, used.bytes / 1e9 - prices.freeGB)) * prices.gbMonth;
  const uploads = Math.ceil(Math.max(0, used.uploads - prices.freeUploads) / 1e6) * prices.millionUploads;
  const reads = Math.ceil(Math.max(0, used.reads - prices.freeReads) / 1e6) * prices.millionReads;
  return { currency: prices.currency, amount: storage + uploads + reads };
}
