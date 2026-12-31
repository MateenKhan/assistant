export type ModelRate = {
  provider: string;
  model: string;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
};

export type Pricing = {
  rates: readonly ModelRate[];
  currencies: Readonly<Record<string, number>>;
  inputSharePercent: number;
  tokensPerCredit: number;
};

export type Selection = Pick<ModelRate, 'provider' | 'model'> & { currency: string };
type Usage = { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number };

function amount(value: number): number {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Expected a non-negative amount');
  return value;
}

function count(value: number): number {
  if (!Number.isSafeInteger(value)) throw new RangeError('Invalid token count');
  return amount(value);
}

function tariff(settings: Pricing, choice: Selection) {
  const { provider, model, currency } = choice;
  const matches = settings.rates.filter(row => row.provider === provider && row.model === model);
  const row = matches[0];
  if (!provider || !model || !row || matches.length !== 1) throw new RangeError('Choose one priced provider and model');
  const rate = settings.currencies[currency];
  if (!/^[A-Z]{3}$/.test(currency) || rate === undefined || !amount(rate) || (currency === 'USD' && rate !== 1)) {
    throw new RangeError('Set the exchange rate in currency units per US dollar');
  }
  return { input: amount(row.inputUsdPerMillion), output: amount(row.outputUsdPerMillion), rate };
}

export function creditsFor(tokens: number, tokensPerCredit: number): number {
  if (!count(tokensPerCredit)) throw new RangeError('Tokens per credit must be positive');
  return amount(tokens) / tokensPerCredit;
}

export function budgetForTokens(settings: Pricing, choice: Selection, tokens: number) {
  const { input, output, rate } = tariff(settings, choice);
  const share = amount(settings.inputSharePercent);
  if (share > 100) throw new RangeError('Input share must be at most 100');
  const cost = rate * (input * share + output * (100 - share)) / 100;
  return amount(cost * amount(tokens) / 1_000_000);
}

export function estimateAllowance(settings: Pricing, choice: Selection, budget: number) {
  const cost = budgetForTokens(settings, choice, 1_000_000);
  if (!amount(cost)) throw new RangeError('A zero price cannot determine an allowance');
  const tokens = count(Math.floor(amount(budget) * 1_000_000 / cost));
  return { tokens, credits: creditsFor(tokens, settings.tokensPerCredit) };
}

export function priceUsage(settings: Pricing, choice: Selection, usage: Usage): number {
  const { input, output, rate } = tariff(settings, choice);
  return amount((count(usage.inputTokens) * input + count(usage.outputTokens) * output) * rate / 1_000_000);
}

export function pricedInput(usage: Usage, readTimes: number, writeTimes: number): number {
  const read = count(usage.cacheReadTokens ?? 0);
  const written = count(usage.cacheWriteTokens ?? 0);
  const plain = Math.max(0, count(usage.inputTokens) - read - written);
  return count(Math.round(plain + read * amount(readTimes) + written * amount(writeTimes)));
}
