import { groqDenial } from './groq-denial';
import type { LanguageModelV4, LanguageModelV4StreamPart } from '@ai-sdk/provider';
import { provider, type Route, type ProviderId } from './catalogue';
import { type Attempt, type Router } from './router';
import { DEFAULT_KEY_CHECK_SETTINGS } from '../browser/keys/key-check';
import { failureStatus } from '../browser/keys/failure-kind';
import { RoutingError } from './failure';

export type KeyReader = (id: ProviderId) => string | null | undefined | Promise<string | null | undefined>;
export type ModelOptions = {
  readKey: KeyReader;
  device?: boolean;
  fetch?: typeof globalThis.fetch;
  onRoute?: (route: Route) => void;
};

function notify(options: ModelOptions, route: Route) {
  try {
    options.onRoute?.(route);
  } catch {
    return;
  }
}

async function client(route: Route, options: ModelOptions, router?: Router): Promise<LanguageModelV4> {
  const row = provider(route.id);
  const apiKey = await options.readKey(row.id);
  if (!apiKey) throw { statusCode: 401 };
  const send = options.fetch ?? globalThis.fetch;
  const request: typeof globalThis.fetch = async (input, init) => {
    const response = await send(input, {
      ...init, redirect: 'error',
      ...(options.device && { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' } as const),
    });
    if (response.ok && !init?.signal?.aborted) router?.observe(route.id, response.headers);
    return response;
  };
  if (row.id === 'anthropic') {
    const { createAnthropic } = await import('@ai-sdk/anthropic');
    const headers = options.device ? (await import('../browser/keys/browser-models')).BROWSER_HEADERS.anthropic : undefined;
    return createAnthropic({ apiKey, fetch: request, headers })(route.model);
  }
  if (row.id === 'google' || row.id === 'google-paid') {
    const { createGoogle } = await import('@ai-sdk/google');
    return createGoogle({ apiKey, fetch: request })(route.model);
  }
  const { createOpenAI } = await import('@ai-sdk/openai');
  const baseURL = row.url.replace('{account}', route.account ?? '');
  return createOpenAI({ apiKey, baseURL, fetch: request, name: row.id }).chat(route.model);
}

export async function checkModel(route: Route, options: ModelOptions, signal: AbortSignal) {
  let denial: string | undefined;
  const send = options.fetch ?? globalThis.fetch;
  const fetch: typeof globalThis.fetch = async (url, init) => {
    const response = await send(url, init);
    if (route.id === 'groq' && response.status === 403) denial = await groqDenial(response.clone());
    return response;
  };
  try {
    const model = await client(route, { ...options, fetch });
    signal.throwIfAborted();
    const result = await model.doGenerate({
      prompt: [{ role: 'user', content: [{ type: 'text', text: DEFAULT_KEY_CHECK_SETTINGS.prompt }] }],
      maxOutputTokens: 64,
      abortSignal: signal,
    });
    const text = result.content.some(part => part.type === 'text' && part.text.trim());
    if (!text) return 'The provider accepted the request but returned no text. Check the model or try a different one.';
    return null;
  } catch (error) {
    if (signal.aborted) return 'The test timed out. Check your connection and try again.';
    if (denial) return denial;
    const status = failureStatus(error);
    if (!status) return 'Could not reach the provider. Check the connection and whether it allows browser requests.';
    const hints: Record<number, string> = {
      400: 'Check the model ID and API key. This model may not support chat.',
      401: 'The provider rejected this key. Check it or use a new one.',
      402: 'Check your account balance or billing setup.',
      403: 'Check key permissions and access to this model.',
      404: 'Model unavailable. Retrieve details and select another model.',
      429: 'Rate limit or quota reached. Check your allowance before retrying.',
    };
    return 'HTTP ' + status + ' · ' + (hints[status] ?? 'The provider could not complete the test. Try again later.');
  }
}

export function probeModel(router: Router, options: ModelOptions, route: Route, instructions: string, prompt: string, signal: AbortSignal) {
  return router.run(async (row, attempt) => {
    const model = await client(row, options, router);
    attempt.signal.throwIfAborted();
    const result = await model.doGenerate({
      prompt: [
        { role: 'system', content: instructions },
        { role: 'user', content: [{ type: 'text', text: prompt }] },
      ],
      abortSignal: attempt.signal,
      maxOutputTokens: 1024,
    });
    const { inputTokens, outputTokens } = result.usage;
    return {
      text: result.content.map(part => part.type === 'text' ? part.text : '').join(''),
      usage: { in: inputTokens.total, out: outputTokens.total, cacheRead: inputTokens.cacheRead, cacheWrite: inputTokens.cacheWrite },
    };
  }, signal, route);
}

async function protect(stream: ReadableStream<LanguageModelV4StreamPart>, attempt: Attempt) {
  const reader = stream.getReader();
  const prefix: LanguageModelV4StreamPart[] = [];
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) throw { statusCode: 502 };
      if (part.value.type === 'error') throw part.value.error;
      prefix.push(part.value);
      if (!['stream-start', 'response-metadata', 'text-start', 'reasoning-start'].includes(part.value.type)) break;
    }
    attempt.signal.throwIfAborted();
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }
  let finish!: () => void;
  let fail!: (error: unknown) => void;
  let watchdog: ReturnType<typeof setTimeout>;
  let stalled = false;
  const stop = () => {
    clearTimeout(watchdog);
    attempt.signal.removeEventListener('abort', cancel);
  };
  const cancel = () => {
    finish();
    void reader.cancel().catch(() => undefined);
  };
  const arm = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      stalled = true;
      fail(new RoutingError('timeout'));
      void reader.cancel().catch(() => undefined);
    }, attempt.timeoutMs);
  };
  attempt.hold(new Promise<void>((resolve, reject) => {
    finish = () => { stop(); resolve(); };
    fail = error => { stop(); reject(error); };
  }));
  attempt.signal.addEventListener('abort', cancel, { once: true });
  arm();
  return new ReadableStream<LanguageModelV4StreamPart>({
    start(controller) {
      for (const part of prefix) controller.enqueue(part);
    },
    async pull(controller) {
      try {
        const part = await reader.read();
        if (stalled) throw new RoutingError('timeout');
        if (part.done) {
          finish();
          controller.close();
        } else {
          if (part.value.type === 'error') throw part.value.error;
          arm();
          controller.enqueue(part.value);
        }
      } catch (error) {
        fail(error);
        controller.error(new Error('Provider stream interrupted'));
        void reader.cancel().catch(() => undefined);
      }
    },
    cancel() {
      finish();
      return reader.cancel();
    },
  });
}

export function routedModel(router: Router, options: ModelOptions): LanguageModelV4 {
  return {
    specificationVersion: 'v4',
    provider: 'assistant-router',
    modelId: 'auto',
    supportedUrls: {},
    doGenerate(call) {
      return router.run(async (route, attempt) => {
        const model = await client(route, options, router);
        if (attempt.signal.aborted) throw new RoutingError('aborted');
        const result = await model.doGenerate({ ...call, abortSignal: attempt.signal });
        notify(options, route);
        return result;
      }, call.abortSignal);
    },
    doStream(call) {
      return router.run(async (route, attempt) => {
        const model = await client(route, options, router);
        if (attempt.signal.aborted) throw new RoutingError('aborted');
        const result = await model.doStream({ ...call, abortSignal: attempt.signal });
        const stream = await protect(result.stream, attempt);
        notify(options, route);
        return { ...result, stream };
      }, call.abortSignal);
    },
  };
}
