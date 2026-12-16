import { describe, expect, it } from 'vitest';
import { classifyProviderError } from './classify';

describe('classifyProviderError', () => {
  it('reads the HTTP status first', () => {
    expect(classifyProviderError({ statusCode: 429 })).toEqual({ code: 'rate_limited', retryable: true, status: 429 });
    expect(classifyProviderError({ statusCode: 529 })).toEqual({ code: 'provider_down', retryable: true, status: 529 });
    expect(classifyProviderError({ statusCode: 401 })).toEqual({ code: 'auth_failed', retryable: false, status: 401 });
    expect(classifyProviderError({ statusCode: 400, message: 'overloaded' })).toEqual({
      code: 'bad_request',
      retryable: false,
      status: 400,
    });
  });

  it('unwraps a retry error to its last failure', () => {
    expect(classifyProviderError({ message: 'retries spent', lastError: { statusCode: 503 } }).code).toBe('provider_down');
  });

  it('falls back to the error code, then the message', () => {
    expect(classifyProviderError({ code: 'ECONNRESET' })).toEqual({ code: 'network', retryable: true });
    expect(classifyProviderError({ code: 'insufficient_quota' })).toEqual({ code: 'quota_exhausted', retryable: true });
    expect(classifyProviderError(new Error('Rate limit reached'))).toEqual({ code: 'rate_limited', retryable: true });
    expect(classifyProviderError(new Error('request timed out'))).toEqual({ code: 'timeout', retryable: true });
  });

  it('ignores the response body', () => {
    expect(classifyProviderError({ statusCode: 400, responseBody: 'rate limit overloaded' }).code).toBe('bad_request');
  });
});
