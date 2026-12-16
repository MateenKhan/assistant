import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import { readServerEvents } from './sse-events';

function streamOf(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

describe('server events', () => {
  it('reads the sources and notice events', async () => {
    const sent: ChatEvent[] = [
      { type: 'notice', reason: 'not_found', text: 'Not in the help.', suggestions: ['Add a shelf'] },
      { type: 'sources', sources: [{ id: 'shelf-add', title: 'Add a shelf', link: '/help/shelf', kind: 'faq' }] },
      { type: 'done' },
    ];
    const seen: ChatEvent[] = [];
    for await (const event of readServerEvents(streamOf(sent.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('')))) {
      seen.push(event);
    }
    expect(seen).toEqual(sent);
  });
});
