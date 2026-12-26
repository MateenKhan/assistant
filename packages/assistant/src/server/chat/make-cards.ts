import type { ToolSet } from 'ai';
import { createCardMaker, type CardMaker } from '../../card-data/card-maker';
import { makeCardsPrompt, makeCardsSettings, type MakeCardsOptions } from '../../card-data/made-cards';

export type ChatCardMaker = CardMaker & { readonly prompt: string };

export function resolveCardMaker(options: MakeCardsOptions | true | undefined, otherTools: ToolSet): ChatCardMaker | null {
  if (!options) return null;
  const settings = makeCardsSettings(options, new Set(Object.keys(otherTools)));
  return { ...createCardMaker(settings), prompt: makeCardsPrompt(settings) };
}
