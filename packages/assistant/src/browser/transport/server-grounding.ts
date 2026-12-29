import type { AnswerCard } from '../../card-data/answer-card';
import type { ChatAbout, ChatCard, ChatErrorCode, ChatEvent, ChatSource } from '../../chat-events';
import { drawableCards } from '../../card-data/read-cards';
import { givenQuery } from '../../question/read-question';
import type { ChatMessage } from '../keys/chat-transport';
import { resolveHeaders, type HeaderSource } from './server-transport';

export type GroundingReply =
  | { kind: 'notice'; events: ChatEvent[] }
  | { kind: 'answer'; actionNames?: string[]; sources: ChatSource[]; cards?: ChatCard[]; answerCards?: AnswerCard[]; system: string; maxOutputTokens: number }
  | { kind: 'error'; code: ChatErrorCode };

export type GroundGate = { about?: ChatAbout; sorry?: string };

export type Ground = (messages: ChatMessage[], signal?: AbortSignal, query?: string, gate?: GroundGate) => Promise<GroundingReply>;

export type ServerGroundingSettings = {
  url: string;
  fetch?: typeof fetch;
  headers?: HeaderSource;
};

const STATUS_CODES: Readonly<Record<number, ChatErrorCode>> = {
  401: 'not_signed_in',
  403: 'chat_disabled',
  429: 'burst',
};

const UNAVAILABLE: GroundingReply = { kind: 'error', code: 'grounding_unavailable' };

const NOTICE_EVENTS: ReadonlySet<string> = new Set<ChatEvent['type']>(['notice', 'sources']);

type Loose = Record<string, unknown>;

function isObject(value: unknown): value is Loose {
  return typeof value === 'object' && value !== null;
}

function isSource(value: unknown): value is ChatSource {
  return isObject(value) && typeof value.id === 'string' && typeof value.title === 'string' && typeof value.kind === 'string';
}

function isSources(value: unknown): value is ChatSource[] {
  return Array.isArray(value) && value.every(isSource);
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isSteps(value: unknown): boolean {
  return value === undefined || (isObject(value) && isTextList(value.desktop) && isTextList(value.phone));
}

function isCards(value: unknown): value is ChatCard[] {
  return Array.isArray(value) && value.every((card) => isSource(card) && typeof (card as Loose).text === 'string' && isSteps((card as Loose).steps));
}

function noticeEvents(value: unknown): ChatEvent[] | null {
  if (!Array.isArray(value)) return null;
  const events = value.filter((event): event is ChatEvent => isObject(event) && NOTICE_EVENTS.has(String(event.type)));
  return events.some((event) => event.type === 'notice') ? events : null;
}

export function parseGroundingReply(value: unknown): GroundingReply {
  if (!isObject(value)) return UNAVAILABLE;
  if (value.kind === 'notice') {
    const events = noticeEvents(value.events);
    return events ? { kind: 'notice', events } : UNAVAILABLE;
  }
  const { sources, system, maxOutputTokens, cards, answerCards } = value;
  const capped = typeof maxOutputTokens === 'number' && Number.isFinite(maxOutputTokens) && maxOutputTokens > 0;
  if (value.kind !== 'answer' || !isSources(sources) || typeof system !== 'string' || system === '' || !capped) return UNAVAILABLE;
  const shown = drawableCards(answerCards);
  return {
    kind: 'answer',
    sources,
    ...(isTextList(value.actionNames) ? { actionNames: value.actionNames } : {}),
    ...(isCards(cards) ? { cards } : {}),
    ...(shown.length > 0 ? { answerCards: shown } : {}),
    system,
    maxOutputTokens,
  };
}

async function readReply(response: Response): Promise<GroundingReply> {
  const refused = STATUS_CODES[response.status];
  if (refused) return { kind: 'error', code: refused };
  if (!response.ok) return UNAVAILABLE;
  try {
    return parseGroundingReply(await response.json());
  } catch {
    return UNAVAILABLE;
  }
}

export function createServerGrounding(settings: ServerGroundingSettings): Ground {
  const doFetch = settings.fetch ?? ((input, init) => globalThis.fetch(input, init));
  return async (messages, signal, query, gate = {}) => {
    const asked = givenQuery(query);
    try {
      const response = await doFetch(settings.url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', accept: 'application/json', ...(await resolveHeaders(settings.headers)) },
        body: JSON.stringify({
          messages,
          ...(asked === null ? {} : { query: asked }),
          ...(gate.about === undefined ? {} : { about: gate.about }),
          ...(gate.sorry === undefined ? {} : { sorry: gate.sorry }),
        }),
        ...(signal ? { signal } : {}),
      });
      return await readReply(response);
    } catch {
      return signal?.aborted ? { kind: 'error', code: 'aborted' } : UNAVAILABLE;
    }
  };
}
