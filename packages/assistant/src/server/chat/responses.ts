import { encodeEvent, SSE_HEADERS, type ChatEvent } from './events';

export function jsonResponse(status: number, body: Readonly<Record<string, unknown>>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

export function eventStream(events: AsyncGenerator<ChatEvent, void>, controller: AbortController): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(stream) {
      const step = await events.next();
      if (step.done) stream.close();
      else stream.enqueue(encoder.encode(encodeEvent(step.value)));
    },
    async cancel() {
      controller.abort();
      await events.return();
    },
  });
}

async function* listed(events: readonly ChatEvent[]): AsyncGenerator<ChatEvent, void> {
  yield* events;
}

export function eventsResponse(events: readonly ChatEvent[]): Response {
  return new Response(eventStream(listed(events), new AbortController()), { status: 200, headers: SSE_HEADERS });
}
