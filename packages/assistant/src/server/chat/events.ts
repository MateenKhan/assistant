import type { ProviderErrorCode } from '../errors/classify';

export type ChatErrorCode = ProviderErrorCode | 'provider_error';

export type ChatEvent =
  | { type: 'model'; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'failover'; from: string; to: string; reason: ProviderErrorCode }
  | { type: 'usage'; inputTokens: number; outputTokens: number; credits: number }
  | { type: 'error'; code: string; resetsAt?: string }
  | { type: 'done' };

export function encodeEvent(event: ChatEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export const SSE_HEADERS: Readonly<Record<string, string>> = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  'x-accel-buffering': 'no',
};
