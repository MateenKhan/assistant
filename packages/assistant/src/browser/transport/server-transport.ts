import type { ChatErrorCode, ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport, SendOptions } from '../keys/chat-transport';
import { readServerEvents } from './sse-events';

export type HeaderSource = Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);

export type ServerTransportSettings = {
  url: string;
  headers?: HeaderSource;
  context?: () => string | undefined;
  fetch?: typeof fetch;
};

const STATUS_CODES: Readonly<Record<number, ChatErrorCode>> = {
  401: 'not_signed_in',
  403: 'chat_disabled',
  429: 'daily_limit',
  502: 'provider_error',
  503: 'not_configured',
};

const LIMIT_CODES: ReadonlySet<string> = new Set<ChatErrorCode>(['daily_limit', 'monthly_cap', 'no_credits', 'limits_unavailable']);

type RefusalBody = { code?: unknown; resetsAt?: unknown };

async function readRefusal(response: Response): Promise<RefusalBody> {
  try {
    const body = (await response.json()) as unknown;
    return typeof body === 'object' && body !== null ? (body as RefusalBody) : {};
  } catch {
    return {};
  }
}

export async function refusalEvent(response: Response): Promise<ChatEvent> {
  const body = await readRefusal(response);
  const bodyCode = typeof body.code === 'string' ? body.code : '';
  const fallback = STATUS_CODES[response.status] ?? 'provider_error';
  const code = response.status === 429 && LIMIT_CODES.has(bodyCode) ? (bodyCode as ChatErrorCode) : fallback;
  return typeof body.resetsAt === 'string' ? { type: 'error', code, resetsAt: body.resetsAt } : { type: 'error', code };
}

export async function resolveHeaders(source: HeaderSource | undefined): Promise<Record<string, string>> {
  if (source === undefined) return {};
  return typeof source === 'function' ? source() : source;
}

function failureCode(signal: AbortSignal | undefined): ChatErrorCode {
  if (signal?.aborted) return 'aborted';
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  return online ? 'network' : 'offline';
}

type BodyFields = Pick<SendOptions, 'selection' | 'notes' | 'lastAnswerAt' | 'summary' | 'language' | 'files' | 'pinned'>;

function memoryFields(options: SendOptions): BodyFields {
  const fields: BodyFields = {};
  if (options.selection && !options.summary) fields.selection = options.selection;
  if (options.files !== undefined) fields.files = options.files;
  if (options.pinned !== undefined) fields.pinned = options.pinned;
  if (options.notes !== undefined) fields.notes = options.notes;
  if (options.lastAnswerAt !== undefined) fields.lastAnswerAt = options.lastAnswerAt;
  if (options.summary !== undefined) fields.summary = options.summary;
  if (options.language !== undefined) fields.language = options.language;
  return fields;
}

export function createServerTransport(settings: ServerTransportSettings): ChatTransport {
  const doFetch = settings.fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function* send(messages: ChatMessage[], options: SendOptions = {}): AsyncIterable<ChatEvent> {
    const { signal } = options;
    try {
      const context = settings.context?.();
      const response = await doFetch(settings.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'text/event-stream', ...(await resolveHeaders(settings.headers)) },
        body: JSON.stringify({ messages, ...(context === undefined ? {} : { context }), ...memoryFields(options) }),
        ...(signal ? { signal } : {}),
      });
      if (!response.ok || !response.body) {
        yield await refusalEvent(response);
        return;
      }
      for await (const event of readServerEvents(response.body, signal)) {
        if (signal?.aborted) break;
        yield event;
        if (event.type === 'done') return;
      }
      if (signal?.aborted) yield { type: 'error', code: 'aborted' };
    } catch {
      yield { type: 'error', code: failureCode(signal) };
    }
  }

  return { send: (messages, options) => send(messages, options) };
}
