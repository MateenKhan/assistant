import { jsonSchema, tool, type JSONSchema7, type ToolSet } from 'ai';
import type { ToolCall } from '../../actions/action-types';
import { cardsTool, madeCards, makeCardsPrompt, makeCardsSettings, type KnownPage, type MakeCardsOptions } from '../../card-data/made-cards';
import type { AnswerCard } from '../../card-data/answer-card';

export type ChatCardMaker = {
  readonly tools: ToolSet;
  readonly prompt: string;
  readonly isMine: (call: ToolCall) => boolean;
  readonly make: (calls: readonly ToolCall[], pages: readonly KnownPage[]) => AnswerCard[];
};

export function resolveCardMaker(options: MakeCardsOptions | true | undefined, otherTools: ToolSet): ChatCardMaker | null {
  if (!options) return null;
  const settings = makeCardsSettings(options);
  const { name, description, schema } = cardsTool(settings);
  if (Object.hasOwn(otherTools, name)) throw new Error(`makeCards: the tool name "${name}" is already used by another tool. Set makeCards.toolName.`);
  const isMine = (call: ToolCall): boolean => call.toolName === name;
  return {
    tools: { [name]: tool({ description, inputSchema: jsonSchema(structuredClone(schema) as JSONSchema7) }) },
    prompt: makeCardsPrompt(settings),
    isMine,
    make: (calls, pages) => madeCards(calls.filter(isMine).map((call) => call.input), pages, settings),
  };
}
