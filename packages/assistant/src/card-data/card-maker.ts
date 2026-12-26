import { jsonSchema, tool, type JSONSchema7, type ToolSet } from 'ai';
import type { ToolCall } from '../actions/action-types';
import type { AnswerCard } from './answer-card';
import { cardsTool, madeCards, type KnownPage, type MakeCardsSettings } from './made-cards';

export type CardMaker = {
  readonly tools: ToolSet;
  readonly isMine: (call: ToolCall) => boolean;
  readonly make: (calls: readonly ToolCall[], pages: readonly KnownPage[]) => AnswerCard[];
};

export function createCardMaker(settings: MakeCardsSettings): CardMaker {
  const { name, description, schema } = cardsTool(settings);
  const isMine = (call: ToolCall): boolean => call.toolName === name;
  return {
    tools: { [name]: tool({ description, inputSchema: jsonSchema(structuredClone(schema) as JSONSchema7) }) },
    isMine,
    make: (calls, pages) => madeCards(calls.filter(isMine).map((call) => call.input), pages, settings),
  };
}
