import type { ChatErrorCode } from '../chat-events';

export type ComparePart = 'answer' | 'combined';

export type CompareModel = {
  id: string;
  provider: string;
  label: string;
  costRank: number;
};

export type CompareTurn = {
  role: 'user' | 'assistant';
  content: string;
};

export type CompareRequest = {
  messages: CompareTurn[];
  context?: string;
  models?: string[];
  leader?: string;
  combine?: boolean;
};

export type CompareEvent =
  | { type: 'models'; models: CompareModel[]; leader: string }
  | { type: 'start'; model: string; part: ComparePart }
  | { type: 'text'; model: string; part: ComparePart; delta: string }
  | { type: 'usage'; model: string; part: ComparePart; inputTokens: number; outputTokens: number; credits: number }
  | { type: 'error'; model: string; part: ComparePart; code: ChatErrorCode; resetsAt?: string }
  | { type: 'finish'; model: string; part: ComparePart }
  | { type: 'done' };
