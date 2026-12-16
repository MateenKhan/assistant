import { redactSecrets } from '../redact';

export const SETUP_ERROR_CODES: readonly string[] = ['bad_key', 'forbidden', 'not_found'];

const STATUS_CODES: Readonly<Record<number, string>> = {
  401: 'bad_key',
  403: 'forbidden',
  404: 'not_found',
  413: 'too_large',
  429: 'busy',
  502: 'upstream_error',
  503: 'timeout',
};

const FALLBACK_STATUS_CODE = 'upstream_error';
const CODE_SHAPE = /^[a-z][a-z0-9_]{0,63}$/;
const SECONDS = /^\d+(?:\.\d+)?$/;

export interface EmbedErrorDetails {
  status?: number;
  retryAfterMs?: number;
}

export class EmbedError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly retryAfterMs?: number;
  readonly setupError: boolean;

  constructor(code: string, message: string, details: EmbedErrorDetails = {}) {
    super(message);
    this.name = 'EmbedError';
    this.code = code;
    if (details.status !== undefined) this.status = details.status;
    if (details.retryAfterMs !== undefined) this.retryAfterMs = details.retryAfterMs;
    this.setupError = SETUP_ERROR_CODES.includes(code);
  }
}

export function codeForStatus(status: number): string {
  return STATUS_CODES[status] ?? FALLBACK_STATUS_CODE;
}

export function parseRetryAfter(value: string | null | undefined, now = Date.now()): number | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  if (SECONDS.test(text)) return Math.round(Number(text) * 1000);
  const at = Date.parse(text);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

export function hideKey(text: string, key: string | undefined): string {
  const hidden = key ? text.split(key).join('***') : text;
  return redactSecrets(hidden);
}

function bodyCode(text: string, key: string | undefined): string | undefined {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return undefined;
  }
  const code = typeof body === 'object' && body !== null ? (body as { code?: unknown }).code : undefined;
  if (typeof code !== 'string' || !CODE_SHAPE.test(code)) return undefined;
  return key && code.includes(key) ? undefined : code;
}

export function statusError(status: number, text: string, retryAfter: string | null, key: string | undefined): EmbedError {
  const code = bodyCode(text, key) ?? codeForStatus(status);
  const retryAfterMs = parseRetryAfter(retryAfter);
  return new EmbedError(code, `embedding service answered ${status} (${code})`, { status, retryAfterMs });
}
