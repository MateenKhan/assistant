import { parseChatBody, type ChatBody } from '../chat/body';

export type CompareBody = ChatBody & {
  models?: string[];
  leader?: string;
  combine?: boolean;
};

function isNameList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every((name) => typeof name === 'string');
}

export function parseCompareBody(value: unknown, maxTurns: number): CompareBody | null {
  const chat = parseChatBody(value, maxTurns);
  if (!chat) return null;
  const body = value as Record<string, unknown>;
  if (body.models !== undefined && !isNameList(body.models)) return null;
  if (body.leader !== undefined && typeof body.leader !== 'string') return null;
  if (body.combine !== undefined && typeof body.combine !== 'boolean') return null;
  return { ...chat, models: body.models, leader: body.leader, combine: body.combine };
}
