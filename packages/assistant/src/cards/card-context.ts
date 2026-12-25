import { createContext, useContext } from 'react';
import type { CardDevice } from '../card-data/answer-card';
import type { Words } from '../language/create-words';
import type { CardHandlers } from './card-press';
import { CARD_DEFAULTS, type CardSettings } from './card-settings';
import { cardWords } from './card-words';

export type CardSurroundings = {
  readonly settings: CardSettings;
  readonly words: Words;
  readonly device: CardDevice;
  readonly locale: string | undefined;
  readonly handlers: CardHandlers;
};

export const CardContext = createContext<CardSurroundings>({
  settings: CARD_DEFAULTS,
  words: cardWords(),
  device: 'desktop',
  locale: undefined,
  handlers: {},
});

export function useCardSurroundings(): CardSurroundings {
  return useContext(CardContext);
}
