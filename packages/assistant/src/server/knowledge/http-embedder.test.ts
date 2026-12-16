import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EmbedError } from './embed-error';
import { MissingKeyError } from './embedder';
import { createHttpEmbedder, HARRIER_QUERY_PROMPT, type HttpEmbedderSettings } from './http-embedder';

const PLANTED_KEY = 'planted-embed-key-value-1234';
const BASE = 'http://embed.test/';

interface Call {
  url: string;
  init: RequestInit;
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function echoFetch(calls: Call[]): typeof fetch {
  return async (input, init = {}) => {
    calls.push({ url: String(input), init });
    const { input: texts } = JSON.parse(String(init.body)) as { input: string[] };
    const data = texts.map((text, index) => ({ index, embedding: [text.length, index] })).reverse();
    return jsonResponse(200, { data });
  };
}

function embedderWith(fetchImpl: typeof fetch, overrides: Partial<HttpEmbedderSettings> = {}) {
  return createHttpEmbedder({
    baseUrlName: 'EMBEDDINGS_BASE_URL',
    apiKeyName: 'EMBEDDINGS_API_KEY',
    model: 'microsoft/harrier-oss-v1-0.6b@f9b9dc8d367d443f2479d27aa5d8d2850c0774ee',
    queryPrefix: HARRIER_QUERY_PROMPT,
    fetch: fetchImpl,
    ...overrides,
  });
}

async function caught(promise: Promise<unknown>): Promise<EmbedError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof EmbedError) return error;
    throw error;
  }
  throw new Error('expected an EmbedError');
}

beforeEach(() => {
  vi.stubEnv('EMBEDDINGS_BASE_URL', BASE);
  vi.stubEnv('EMBEDDINGS_API_KEY', PLANTED_KEY);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('http embedder requests', () => {
  it('posts to /v1/embeddings with the key and keeps input order', async () => {
    const calls: Call[] = [];
    const embedder = embedderWith(echoFetch(calls), { documentPrefix: '' });
    const vectors = await embedder.embedDocuments(['a', 'bbb', 'cc']);
    expect(vectors).toEqual([[1, 0], [3, 1], [2, 2]]);
    expect(calls[0]?.url).toBe('http://embed.test/v1/embeddings');
    expect(calls[0]?.init.method).toBe('POST');
    expect(new Headers(calls[0]?.init.headers).get('authorization')).toBe(`Bearer ${PLANTED_KEY}`);
    expect(embedder.model).toBe('microsoft/harrier-oss-v1-0.6b@f9b9dc8d367d443f2479d27aa5d8d2850c0774ee');
  });

  it('adds the query prompt to a query and the document prefix to documents', async () => {
    const calls: Call[] = [];
    const embedder = embedderWith(echoFetch(calls), { documentPrefix: 'passage: ' });
    await embedder.embedQuery('add a shelf');
    await embedder.embedDocuments(['shelves']);
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ input: [`${HARRIER_QUERY_PROMPT}add a shelf`] });
    expect(JSON.parse(String(calls[1]?.init.body))).toEqual({ input: ['passage: shelves'] });
    expect(HARRIER_QUERY_PROMPT).toBe('Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery: ');
  });

  it('sends no authorization header when no key is set', async () => {
    vi.stubEnv('EMBEDDINGS_API_KEY', '');
    const calls: Call[] = [];
    await embedderWith(echoFetch(calls)).embedQuery('x');
    expect(new Headers(calls[0]?.init.headers).has('authorization')).toBe(false);
  });

  it('throws MissingKeyError when the base URL is not set', async () => {
    vi.stubEnv('EMBEDDINGS_BASE_URL', '');
    const embedder = embedderWith(echoFetch([]));
    await expect(embedder.embedQuery('x')).rejects.toBeInstanceOf(MissingKeyError);
    await expect(embedder.embedDocuments(['x'])).rejects.toBeInstanceOf(MissingKeyError);
  });

  it('reads the model and revision from /info', async () => {
    const calls: Call[] = [];
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      calls.push({ url: String(input), init });
      return jsonResponse(200, { model_id: 'microsoft/harrier-oss-v1-0.6b', model_sha: 'f9b9dc8d' });
    };
    expect(await embedderWith(fetchImpl).info()).toEqual({ modelId: 'microsoft/harrier-oss-v1-0.6b', revision: 'f9b9dc8d' });
    expect(calls[0]?.url).toBe('http://embed.test/info');
    expect(calls[0]?.init.method).toBe('GET');
    const gateway: typeof fetch = async () => jsonResponse(200, { modelId: 'm', revision: 'r' });
    expect(await embedderWith(gateway).info()).toEqual({ modelId: 'm', revision: 'r' });
  });
});

describe('http embedder timeouts', () => {
  function hangingFetch(calls: number[]): typeof fetch {
    return (_input, init = {}) =>
      new Promise((_resolve, reject) => {
        calls.push(1);
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
  }

  it('aborts a query after 3 seconds and does not retry', async () => {
    vi.useFakeTimers();
    const calls: number[] = [];
    const pending = caught(embedderWith(hangingFetch(calls)).embedQuery('slow'));
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(2_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    const error = await pending;
    expect(error.code).toBe('timeout');
    expect(calls).toHaveLength(1);
  });

  it('gives documents 30 seconds by default', async () => {
    vi.useFakeTimers();
    const calls: number[] = [];
    const pending = caught(embedderWith(hangingFetch(calls)).embedDocuments(['slow']));
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect((await pending).code).toBe('timeout');
    expect(calls).toHaveLength(1);
  });
});

describe('http embedder errors', () => {
  const STATUS_CODES: ReadonlyArray<readonly [number, string, boolean]> = [
    [401, 'bad_key', true],
    [403, 'forbidden', true],
    [404, 'not_found', true],
    [413, 'too_large', false],
    [429, 'busy', false],
    [503, 'timeout', false],
    [502, 'upstream_error', false],
  ];

  for (const [status, code, setupError] of STATUS_CODES) {
    it(`maps status ${status} to ${code}`, async () => {
      const fetchImpl: typeof fetch = async () => new Response(`echo ${PLANTED_KEY}`, { status });
      const error = await caught(embedderWith(fetchImpl).embedQuery('x'));
      expect(error.code).toBe(code);
      expect(error.status).toBe(status);
      expect(error.setupError).toBe(setupError);
    });
  }

  it('prefers the code in the JSON body', async () => {
    const fetchImpl: typeof fetch = async () => jsonResponse(429, { code: 'quota_spent', message: PLANTED_KEY });
    const error = await caught(embedderWith(fetchImpl).embedDocuments(['x']));
    expect(error.code).toBe('quota_spent');
    expect(error.setupError).toBe(false);
  });

  it('marks a setup code from the body as a setup error', async () => {
    const fetchImpl: typeof fetch = async () => jsonResponse(500, { code: 'bad_key' });
    expect((await caught(embedderWith(fetchImpl).embedQuery('x'))).setupError).toBe(true);
  });

  it('parses retry-after in seconds and as a date', async () => {
    const seconds: typeof fetch = async () => jsonResponse(429, {}, { 'retry-after': '7' });
    expect((await caught(embedderWith(seconds).embedQuery('x'))).retryAfterMs).toBe(7_000);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
    const date: typeof fetch = async () => jsonResponse(503, {}, { 'retry-after': 'Thu, 17 Dec 2026 10:00:12 GMT' });
    expect((await caught(embedderWith(date).embedQuery('x'))).retryAfterMs).toBe(12_000);
    const none: typeof fetch = async () => jsonResponse(502, {});
    expect((await caught(embedderWith(none).embedQuery('x'))).retryAfterMs).toBeUndefined();
  });

  it('says unreachable when the network fails', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new TypeError(`fetch failed for Bearer ${PLANTED_KEY}`);
    };
    const error = await caught(embedderWith(fetchImpl).embedQuery('x'));
    expect(error.code).toBe('unreachable');
    expect(error.setupError).toBe(false);
  });

  it('says bad_response when the answer has the wrong number of vectors', async () => {
    const fetchImpl: typeof fetch = async () => jsonResponse(200, { data: [{ index: 0, embedding: [1] }] });
    expect((await caught(embedderWith(fetchImpl).embedDocuments(['a', 'b']))).code).toBe('bad_response');
  });

  it('never puts the key in a thrown message', async () => {
    const failures: (typeof fetch)[] = [
      async () => {
        throw new Error(`socket closed ${PLANTED_KEY}`);
      },
      async () => jsonResponse(401, { code: 'bad_key', message: `key ${PLANTED_KEY} refused` }),
      async () => new Response(`<html>${PLANTED_KEY}</html>`, { status: 502 }),
      async () => jsonResponse(200, { data: PLANTED_KEY }),
      async () => jsonResponse(200, { data: [{ embedding: PLANTED_KEY }] }),
    ];
    for (const fetchImpl of failures) {
      for (const run of [(e: ReturnType<typeof embedderWith>) => e.embedQuery('x'), (e: ReturnType<typeof embedderWith>) => e.info()]) {
        const error = await caught(run(embedderWith(fetchImpl)));
        const shown = [error.message, String(error), error.stack ?? '', JSON.stringify(error), String(error.cause ?? '')].join('\n');
        expect(shown).not.toContain(PLANTED_KEY);
      }
    }
  });
});
