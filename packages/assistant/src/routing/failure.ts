import { providerLimits, retryAt, type ProviderLimit } from '../provider-usage';

export type Reason = 'credentials' | 'quota' | 'timeout' | 'provider_down' | 'invalid_request' | 'aborted';
export type Health = { reason?: Reason; failures: number; until?: number; limits?: ProviderLimit[] };

export class RoutingError extends Error {
  constructor(readonly code: Reason | 'unavailable', readonly retryAt?: number) {
    super(code);
  }
}

export function limitsFor(headers: Headers, now: number) {
  const fields = Object.fromEntries(headers);
  for (const key of ['requests', 'tokens', 'input-tokens', 'output-tokens']) {
    const reset = 'x-ratelimit-reset-' + key;
    const raw = fields[reset];
    if (!raw || !/^\d+$/.test(raw)) continue;
    const value = Number(raw);
    const stamp = value > 1e12 ? value : value > 1e9 ? value * 1000 : now + value * 1000;
    if (stamp > now && stamp <= 8640000000000000) fields[reset] = new Date(stamp).toISOString();
  }
  return providerLimits(fields, now);
}

function resetTime(headers: Headers, now: number) {
  const retry = retryAt(headers.get('retry-after')?.trim(), now);
  if (retry) return retry;
  const exhausted = limitsFor(headers, now).filter(item => item.remaining === 0 && item.resetsAt);
  if (exhausted.length) return Math.max(...exhausted.map(item => item.resetsAt!));
  const fields = new Headers(headers);
  for (const unit of ['requests', 'tokens']) fields.set('x-ratelimit-remaining-' + unit, '0');
  const generic = fields.get('x-ratelimit-reset');
  if (generic) {
    fields.set('x-ratelimit-remaining-input-tokens', '0');
    fields.set('x-ratelimit-reset-input-tokens', generic);
  }
  const end = Math.max(...limitsFor(fields, now).map(item => item.resetsAt ?? 0));
  return end > now ? end : undefined;
}

export function classify(error: unknown, now: number, previous: number): Health {
  const e = (error ?? {}) as { statusCode?: number; status?: number; responseHeaders?: HeadersInit; headers?: HeadersInit };
  const status = e.statusCode ?? e.status;
  const failures = previous + 1;
  if (error instanceof DOMException && error.name === 'AbortError') return { reason: 'aborted', failures };
  if (error instanceof RoutingError && error.code === 'aborted') return { reason: 'aborted', failures };
  if (status === 401 || status === 403 || status === 404) return { reason: 'credentials', failures };
  if (!status && !(error instanceof TypeError) && !(error instanceof RoutingError) && !(error as { isRetryable?: boolean } | null)?.isRetryable) {
    return { reason: 'invalid_request', failures };
  }
  if (status && status < 500 && status !== 429 && status !== 408 && status !== 402) return { reason: 'invalid_request', failures };
  const quota = status === 429 || status === 402;
  const reason = quota ? 'quota' : status === 408 || (error instanceof RoutingError && error.code === 'timeout') ? 'timeout' : 'provider_down';
  const until = resetTime(new Headers(e.responseHeaders ?? e.headers), now);
  if (status === 402 && !until) return { reason, failures };
  const fallback = Math.min(3600000, (quota ? 60000 : 5000) * 2 ** Math.min(previous, 10));
  return { reason, failures, until: until ?? now + fallback };
}
