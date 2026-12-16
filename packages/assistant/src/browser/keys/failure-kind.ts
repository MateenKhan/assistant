export type FailureKind = 'auth' | 'quota' | 'blocked' | 'failed';

type Inspectable = {
  statusCode?: unknown;
  status?: unknown;
  name?: unknown;
  message?: unknown;
  cause?: unknown;
  lastError?: unknown;
  response?: { status?: unknown };
};

const STATUS_KINDS: Readonly<Record<number, FailureKind>> = {
  401: 'auth',
  403: 'auth',
  402: 'quota',
  429: 'quota',
};

const BROWSER_REFUSAL = /\bcors\b|browser/i;
const MAX_DEPTH = 5;

function chainOf(error: unknown): Inspectable[] {
  const chain: Inspectable[] = [];
  let current: unknown = error;
  while (current && typeof current === 'object' && chain.length < MAX_DEPTH) {
    const item = current as Inspectable;
    chain.push(item);
    current = item.lastError ?? item.cause;
  }
  return chain;
}

function statusOf(item: Inspectable): number | undefined {
  const status = item.statusCode ?? item.status ?? item.response?.status;
  return typeof status === 'number' ? status : undefined;
}

export function failureStatus(error: unknown): number | undefined {
  for (const item of chainOf(error)) {
    const status = statusOf(item);
    if (status !== undefined) return status;
  }
  return undefined;
}

function isNetworkRefusal(item: Inspectable): boolean {
  return item instanceof TypeError || item.name === 'TypeError';
}

export function failureKind(error: unknown): FailureKind {
  const chain = chainOf(error);
  const status = failureStatus(error);
  if (status === 403 && chain.some((item) => BROWSER_REFUSAL.test(String(item.message ?? '')))) return 'blocked';
  if (status !== undefined) return STATUS_KINDS[status] ?? 'failed';
  return chain.some(isNetworkRefusal) ? 'blocked' : 'failed';
}
