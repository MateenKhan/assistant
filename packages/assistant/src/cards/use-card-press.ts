import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { AnswerCard, CardAction } from '../card-data/answer-card';
import type { Words } from '../language/create-words';
import { nextPress, NOT_PRESSED, type CardHandlers, type PressState } from './card-press';

export type CardPress = { readonly state: PressState; readonly press: (action: CardAction) => void };

export function useCardPress(card: AnswerCard, handlers: CardHandlers, words: Words): CardPress {
  const [state, tell] = useReducer(nextPress, NOT_PRESSED);
  const shown = useRef(true);
  const working = useRef(false);
  const latest = useRef({ card, handlers, words });
  latest.current = { card, handlers, words };

  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const press = useCallback((action: CardAction): void => {
    const now = latest.current;
    if (working.current) return;
    if (action.ask !== undefined) {
      now.handlers.onAsk?.(now.words.text(action.ask));
      return;
    }
    const { onPress } = now.handlers;
    if (!onPress) return;
    working.current = true;
    tell({ kind: 'pressed', action: action.id });
    const finish = (step: Parameters<typeof tell>[0]): void => {
      working.current = false;
      if (shown.current) tell(step);
    };
    Promise.resolve()
      .then(() => onPress(now.card, action))
      .then(
        (reply) => finish({ kind: 'replied', reply }),
        () => finish({ kind: 'failed' }),
      );
  }, []);

  return { state, press };
}
