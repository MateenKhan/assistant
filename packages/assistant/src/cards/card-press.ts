import type { AnswerCard, CardAction, CardTone } from '../card-data/answer-card';
import type { Text } from '../language/language-file';

export type CardReply = {
  readonly text?: Text;
  readonly tone?: CardTone;
  readonly actions?: readonly CardAction[];
  readonly choices?: readonly CardAction[];
};

export type PressCard = (card: AnswerCard, action: CardAction) => CardReply | void | Promise<CardReply | void>;

export type PressState = {
  readonly working: string | null;
  readonly failed: boolean;
  readonly text: Text | null;
  readonly tone: CardTone;
  readonly actions: readonly CardAction[] | null;
  readonly choices: readonly CardAction[];
};

export type PressStep =
  | { readonly kind: 'pressed'; readonly action: string }
  | { readonly kind: 'replied'; readonly reply: CardReply | void }
  | { readonly kind: 'failed' };

export const NOT_PRESSED: PressState = { working: null, failed: false, text: null, tone: 'plain', actions: null, choices: [] };

export function nextPress(state: PressState, step: PressStep): PressState {
  if (step.kind === 'pressed') return { ...state, working: step.action, failed: false };
  if (step.kind === 'failed') return { ...state, working: null, failed: true };
  if (!step.reply) return { ...state, working: null, failed: false };
  const { text, tone, actions, choices } = step.reply;
  return {
    working: null,
    failed: false,
    text: text ?? null,
    tone: tone ?? 'plain',
    actions: actions ?? state.actions,
    choices: choices ?? [],
  };
}

export type CardHandlers = {
  readonly onPress?: PressCard;
  readonly onAsk?: (question: string) => void;
};

export function canPress(action: CardAction, handlers: CardHandlers): boolean {
  if (action.link !== undefined) return true;
  return action.ask !== undefined ? handlers.onAsk !== undefined : handlers.onPress !== undefined;
}
