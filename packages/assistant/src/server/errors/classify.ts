export type ProviderErrorCode =
  | 'provider_down'
  | 'rate_limited'
  | 'quota_exhausted'
  | 'auth_failed'
  | 'network'
  | 'timeout'
  | 'bad_request';

export type ClassifiedError = {
  code: ProviderErrorCode;
  retryable: boolean;
  status?: number;
};

type Verdict = Omit<ClassifiedError, 'status'>;

const RETRYABLE: Readonly<Record<ProviderErrorCode, boolean>> = {
  provider_down: true,
  rate_limited: true,
  quota_exhausted: true,
  auth_failed: false,
  network: true,
  timeout: true,
  bad_request: false,
};

function verdict(code: ProviderErrorCode): Verdict {
  return { code, retryable: RETRYABLE[code] };
}

const STATUS_RULES: ReadonlyArray<{ test: (status: number) => boolean; code: ProviderErrorCode }> = [
  { test: (status) => status === 401 || status === 403, code: 'auth_failed' },
  { test: (status) => status === 402, code: 'quota_exhausted' },
  { test: (status) => status === 408, code: 'timeout' },
  { test: (status) => status === 429, code: 'rate_limited' },
  { test: (status) => status >= 500, code: 'provider_down' },
  { test: (status) => status >= 400, code: 'bad_request' },
];

const ERROR_CODE_RULES: Readonly<Record<string, ProviderErrorCode>> = {
  ECONNREFUSED: 'network',
  ENOTFOUND: 'network',
  ECONNRESET: 'network',
  EAI_AGAIN: 'network',
  EPIPE: 'network',
  ETIMEDOUT: 'timeout',
  UND_ERR_CONNECT_TIMEOUT: 'timeout',
  UND_ERR_HEADERS_TIMEOUT: 'timeout',
  insufficient_quota: 'quota_exhausted',
  rate_limit_exceeded: 'rate_limited',
  overloaded_error: 'provider_down',
  authentication_error: 'auth_failed',
  invalid_api_key: 'auth_failed',
};

const ERROR_NAME_RULES: Readonly<Record<string, ProviderErrorCode>> = {
  TimeoutError: 'timeout',
};

const MESSAGE_RULES: ReadonlyArray<{ pattern: RegExp; code: ProviderErrorCode }> = [
  { pattern: /usage limit reached|credit balance|insufficient.?quota|billing/, code: 'quota_exhausted' },
  { pattern: /authentication|invalid api key|unauthori[sz]ed/, code: 'auth_failed' },
  { pattern: /rate.?limit|too many requests/, code: 'rate_limited' },
  { pattern: /overloaded|\b529\b|\b503\b|service unavailable/, code: 'provider_down' },
  { pattern: /timed? ?out/, code: 'timeout' },
  { pattern: /econnrefused|enotfound|econnreset|\bdns\b|network|fetch failed/, code: 'network' },
];

type ErrorLike = {
  statusCode?: unknown;
  status?: unknown;
  code?: unknown;
  name?: unknown;
  message?: unknown;
  lastError?: unknown;
  cause?: unknown;
};

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : { message: String(error) };
}

function innermost(error: unknown): ErrorLike {
  let current = asErrorLike(error);
  for (let depth = 0; depth < 5; depth++) {
    const inner = current.lastError ?? (statusOf(current) === undefined ? current.cause : undefined);
    if (inner === undefined || inner === null) return current;
    current = asErrorLike(inner);
  }
  return current;
}

function statusOf(error: ErrorLike): number | undefined {
  if (typeof error.statusCode === 'number') return error.statusCode;
  if (typeof error.status === 'number') return error.status;
  return undefined;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function classifyProviderError(error: unknown): ClassifiedError {
  const inner = innermost(error);
  const status = statusOf(inner);
  if (status !== undefined) {
    const rule = STATUS_RULES.find((candidate) => candidate.test(status));
    if (rule) return { ...verdict(rule.code), status };
  }
  const byCode = ERROR_CODE_RULES[textOf(inner.code)];
  if (byCode) return verdict(byCode);
  const byName = ERROR_NAME_RULES[textOf(inner.name)];
  if (byName) return verdict(byName);
  const message = textOf(inner.message).toLowerCase();
  const byMessage = MESSAGE_RULES.find((rule) => rule.pattern.test(message));
  if (byMessage) return verdict(byMessage.code);
  return verdict('provider_down');
}
