import { readServerEvents } from '../browser/transport/sse-events';
import type { CompareEvent, CompareRequest } from './compare-events';

export type CompareTransport = {
  send(request: CompareRequest, options?: { signal?: AbortSignal }): AsyncIterable<CompareEvent>;
};

export type CompareTransportSettings = {
  url: string;
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  fetch?: typeof fetch;
};

async function headersOf(source: CompareTransportSettings['headers']): Promise<Record<string, string>> {
  if (source === undefined) return {};
  return typeof source === 'function' ? source() : source;
}

export function createCompareTransport(settings: CompareTransportSettings): CompareTransport {
  const doFetch = settings.fetch ?? ((input, init) => globalThis.fetch(input, init));
  async function* send(request: CompareRequest, options: { signal?: AbortSignal } = {}): AsyncIterable<CompareEvent> {
    const response = await doFetch(settings.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream', ...(await headersOf(settings.headers)) },
      body: JSON.stringify(request),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    if (!response.ok || !response.body) throw new Error(`compare refused with ${response.status}`);
    for await (const event of readServerEvents(response.body, options.signal)) {
      yield event as unknown as CompareEvent;
      if ((event as { type: string }).type === 'done') return;
    }
  }
  return { send: (request, options) => send(request, options) };
}
