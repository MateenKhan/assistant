import type { ModelMessage } from 'ai';
import { givenQuery } from '../../question/read-question';
import { fenceAsData } from '../fence';

export type ChatRole = 'user' | 'assistant';

export type ChatTurn = {
  role: ChatRole;
  content: string;
};

export type ChatBody = {
  messages: ChatTurn[];
  context?: string;
  query?: string;
};

const ROLES: ReadonlySet<string> = new Set<ChatRole>(['user', 'assistant']);

function isTurn(value: unknown): value is ChatTurn {
  if (typeof value !== 'object' || value === null) return false;
  const turn = value as Record<string, unknown>;
  return typeof turn.role === 'string' && ROLES.has(turn.role) && typeof turn.content === 'string';
}

export function parseChatBody(value: unknown, maxTurns: number): ChatBody | null {
  if (typeof value !== 'object' || value === null) return null;
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.messages) || body.messages.length === 0) return null;
  if (body.messages.length > maxTurns || !body.messages.every(isTurn)) return null;
  if (body.context !== undefined && typeof body.context !== 'string') return null;
  const query = givenQuery(body.query);
  return query === null ? { messages: body.messages, context: body.context } : { messages: body.messages, context: body.context, query };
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
