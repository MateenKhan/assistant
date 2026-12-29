/* keep: A single quota window. Times are absolute Unix milliseconds, never a guessed billing period. */
export type ProviderLimit = {
  readonly label: string;
  readonly usedPercent?: number;
  readonly remaining?: number;
  readonly limit?: number;
  readonly resetsAt?: number;
};

export type RecordedUsage = {
  readonly since: number;
  readonly requests: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
};

export type ProviderUsage = {
  readonly provider: string;
  readonly model: string;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly limits?: readonly ProviderLimit[];
  readonly credits?: number;
};

type HeaderMap = Readonly<Record<string, string>>;

function count(raw?: string): number | undefined {
  if (!raw?.trim()) return;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function reset(raw: string | undefined, now: number): number | undefined {
  if (!raw) return;
  const time = raw.trim();
  const units = { ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 };
  let delay = 0;
  const left = time.replace(/(\d+(?:\.\d+)?)(ms|s|m|h|d)/g, (_, n, unit: keyof typeof units) => {
    delay += Number(n) * units[unit];
    return '';
  });
  if (!left && delay > 0 && Number.isSafeInteger(Math.round(now + delay))) return Math.round(now + delay);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(time)) return;
  const stamp = Date.parse(time);
  return Number.isFinite(stamp) ? stamp : undefined;
}

export function retryAt(raw?: string, now = Date.now()): number | undefined {
  if (!raw) return;
  const stamp = /^\d+$/.test(raw) ? now + Number(raw) * 1000 : Date.parse(raw);
  return Number.isFinite(new Date(stamp).getTime()) && stamp > now ? stamp : undefined;
}

export function providerLimits(headers?: HeaderMap, now = Date.now()): ProviderLimit[] {
  if (!headers) return [];
  const h: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(headers)) if (typeof value === 'string') h[key.toLowerCase()] = value;
  const limits: ProviderLimit[] = [];
  for (const period of ['primary', 'secondary']) {
    const prefix = 'x-codex-' + period + '-';
    const percent = count(h[prefix + 'used-percent']);
    const minutes = count(h[prefix + 'window-minutes']);
    const seconds = count(h[prefix + 'reset-at']);
    if (percent === undefined || percent > 100) continue;
    const label = !minutes ? period : minutes % 1440 === 0 ? minutes / 1440 + 'd' : minutes % 60 === 0 ? minutes / 60 + 'h' : minutes + 'm';
    const resetsAt = seconds && seconds < 8640000000000 ? seconds * 1000 : undefined;
    limits.push({ label, usedPercent: percent, ...(resetsAt && { resetsAt }) });
  }
  for (const unit of ['requests', 'tokens', 'input-tokens', 'output-tokens']) {
    const remaining = count(h['x-ratelimit-remaining-' + unit] ?? h['anthropic-ratelimit-' + unit + '-remaining']);
    const limit = count(h['x-ratelimit-limit-' + unit] ?? h['anthropic-ratelimit-' + unit + '-limit']);
    const resetsAt = reset(h['x-ratelimit-reset-' + unit] ?? h['anthropic-ratelimit-' + unit + '-reset'], now);
    if (remaining === undefined) continue;
    limits.push({
      label: unit.replace('-', ' '), remaining, ...(resetsAt && { resetsAt }),
      ...(limit && remaining <= limit ? { limit, usedPercent: (1 - remaining / limit) * 100 } : {}),
    });
  }
  return limits;
}

/* keep: Forward only documented usage fields from the local plan connection. */
export function planHeaders(headers: Headers): Headers {
  const safe = new Headers();
  headers.forEach((value, key) => {
    if (/^x-codex-(primary|secondary)-(used-percent|reset-at|window-minutes)$/.test(key) && count(value) !== undefined) safe.set(key, value);
    if (key === 'retry-after' && retryAt(value)) safe.set(key, value);
  });
  return safe;
}

export function errorReset(error: unknown): string | undefined {
  const h = (error as { responseHeaders?: HeaderMap } | null)?.responseHeaders;
  const time = retryAt(h?.['retry-after'] ?? h?.['Retry-After']);
  return time ? new Date(time).toISOString() : undefined;
}
