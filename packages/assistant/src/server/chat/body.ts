import { readSelection, type ChatSelection } from '../../actions/selection';
import type { ModelMessage } from 'ai';
import type { ChatNotePage } from '../../chat-events';
import type { ChatAbout } from '../../chat-events';
import { givenAbout, givenQuery, givenSorry } from '../../question/read-question';
import { fenceAsData } from '../fence';
import { readPages } from './memory/note';

export type ChatRole = 'user' | 'assistant';

export type ChatTurn = {
  role: ChatRole;
  content: string;
  pages?: ChatNotePage[];
};

export type ChatBody = {
  selection?: ChatSelection;
  messages: ChatTurn[];
  context?: string;
  query?: string;
  notes?: unknown[];
  lastAnswerAt?: number;
  summary?: true;
  language?: string;
  about?: ChatAbout;
  sorry?: string;
  files?: unknown[];
  pinned?: string[];
};

const MAX_PINNED = 6;
const MAX_REF_CHARS = 300;

const MAX_RAW_NOTES = 200;
const MAX_RAW_PAGES = 12;

const ROLES: ReadonlySet<string> = new Set<ChatRole>(['user', 'assistant']);

function isTurn(value: unknown): value is ChatTurn {
  if (typeof value !== 'object' || value === null) return false;
  const turn = value as Record<string, unknown>;
  return typeof turn.role === 'string' && ROLES.has(turn.role) && typeof turn.content === 'string';
}

export function parseChatBody(value: unknown, maxTurns: number): ChatBody | null {
  if (typeof value !== 'object' || value === null) return null;
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.messages)) return null;
  if (body.messages.length === 0 && !(body.summary === true && Array.isArray(body.notes))) return null;
  if (body.messages.length > maxTurns || !body.messages.every(isTurn)) return null;
  if (body.context !== undefined && typeof body.context !== 'string') return null;
  const query = givenQuery(body.query);
  const parsed: ChatBody = { messages: body.messages.map(plainTurn), context: body.context };
  if (body.selection !== undefined) {
    const item = readSelection(body.selection);
    if (!item || body.summary === true) return null;
    parsed.selection = item;
  }
  if (query !== null) parsed.query = query;
  if (Array.isArray(body.notes)) parsed.notes = body.notes.slice(-MAX_RAW_NOTES);
  if (typeof body.lastAnswerAt === 'number' && Number.isFinite(body.lastAnswerAt)) parsed.lastAnswerAt = body.lastAnswerAt;
  if (body.summary === true) parsed.summary = true;
  if (typeof body.language === 'string') parsed.language = body.language;
  const about = givenAbout(body.about);
  if (about) parsed.about = about;
  const sorry = givenSorry(body.sorry);
  if (sorry) parsed.sorry = sorry;
  const last = [...(body.messages as Record<string, unknown>[])].reverse().find((turn) => turn.role === 'user');
  const files = Array.isArray(body.files) ? body.files : last?.files;
  if (Array.isArray(files) && files.length > 0) parsed.files = files;
  const pinned = Array.isArray(body.pinned) ? body.pinned : last?.pages;
  if (Array.isArray(pinned)) {
    const refs = pinned.filter((ref): ref is string => typeof ref === 'string' && ref.trim() !== '' && ref.length <= MAX_REF_CHARS);
    if (refs.length > 0) parsed.pinned = refs.slice(0, MAX_PINNED);
  }
  return parsed;
}

function plainTurn(turn: ChatTurn): ChatTurn {
  const pages = turn.role === 'assistant' ? readPages(turn.pages).slice(0, MAX_RAW_PAGES) : [];
  return pages.length > 0 ? { role: turn.role, content: turn.content, pages } : { role: turn.role, content: turn.content };
}

export function toModelMessages(body: ChatBody, fenceUserText: boolean): ModelMessage[] {
  return body.messages.map((turn) => {
    if (turn.role === 'assistant') return { role: 'assistant', content: turn.content };
    return { role: 'user', content: fenceUserText ? fenceAsData(turn.content) : turn.content };
  });
}

export function contextBlock(context: string | undefined): string {
  if (context === undefined || context.trim() === '') return '';
  return `\n\nPage context:\n${fenceAsData(context)}`;
}
