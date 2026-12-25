import { useEffect, useRef, type RefObject } from 'react';
import type { AnswerCard, CardAction } from '../card-data/answer-card';
import { cardLink } from '../card-data/card-links';
import { Icon } from '../ui/Icon';
import { ICON_PATHS, type IconName } from '../ui/icon-paths';
import { IconButton } from '../ui/IconButton';
import { Tooltip } from '../ui/Tooltip';
import { CardAnchor } from './CardAnchor';
import { useCardSurroundings } from './card-context';
import { canPress } from './card-press';
import type { CardPress } from './use-card-press';

export type CardActionsProps = { card: AnswerCard; frame: RefObject<HTMLElement>; pressing: CardPress };

function iconOf(action: CardAction, fallback: IconName): IconName {
  return action.icon !== undefined && Object.hasOwn(ICON_PATHS, action.icon) ? (action.icon as IconName) : fallback;
}

function usualIcon(action: CardAction): IconName {
  if (action.link !== undefined) return 'open-link';
  return action.ask !== undefined ? 'send' : 'check';
}

function useFocusKept(frame: RefObject<HTMLElement>, answered: unknown): void {
  const first = useRef(true);
  const hadFocus = useRef(false);
  useEffect(() => {
    const note = (): void => {
      hadFocus.current = frame.current?.contains(document.activeElement) ?? false;
    };
    document.addEventListener('focusin', note);
    return () => document.removeEventListener('focusin', note);
  }, [frame]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hadFocus.current && document.activeElement === document.body) frame.current?.focus();
  }, [frame, answered]);
}

export function CardActions({ card, frame, pressing: { state, press } }: CardActionsProps) {
  const { words, handlers } = useCardSurroundings();
  const title = words.text(card.title);
  const actions = (state.actions ?? card.actions ?? []).filter((action) => canPress(action, handlers));
  const waiting = state.working === null ? undefined : words.say('card.working');
  const text = state.failed ? words.say('card.failed') : waiting ? '' : state.text === null ? '' : words.text(state.text);
  useFocusKept(frame, state);

  const button = (action: CardAction) => {
    const name = words.text(action.label);
    const label = words.say('card.action', { action: name, title });
    const testId = `card-${card.id}-${action.id}`;
    if (action.link !== undefined) {
      if (!cardLink(action.link)) return null;
      return (
        <Tooltip key={action.id} text={name} data-testid={`${testId}-tip`}>
          {() => (
            <CardAnchor href={action.link} name={label} className="assistant-icon-button" data-testid={testId}>
              <Icon name={iconOf(action, usualIcon(action))} />
            </CardAnchor>
          )}
        </Tooltip>
      );
    }
    return (
      <span key={action.id} className="assistant-card-action" data-main={action.main ? 'true' : undefined} data-working={state.working === action.id || undefined}>
        <IconButton
          icon={iconOf(action, usualIcon(action))}
          aria-label={label}
          disabledReason={waiting}
          data-testid={testId}
          onPress={() => press(action)}
        />
      </span>
    );
  };

  return (
    <div className="assistant-card-foot" data-empty={actions.length === 0 && text === '' && state.choices.length === 0 ? 'true' : undefined}>
      <p
        className="assistant-card-status"
        role="status"
        data-tone={state.failed ? 'danger' : state.tone}
        data-testid={`card-${card.id}-status`}
      >
        {text}
      </p>
      {state.choices.length > 0 ? (
        <ul className="assistant-card-choices" data-testid={`card-${card.id}-choices`}>
          {state.choices.map((choice) => {
            const name = words.text(choice.label);
            return (
              <li key={choice.id} className="assistant-card-choice">
                <span>{name}</span>
                <IconButton
                  icon={iconOf(choice, 'check')}
                  size="small"
                  aria-label={words.say('card.choose', { choice: name })}
                  disabledReason={waiting}
                  data-testid={`card-${card.id}-choice-${choice.id}`}
                  onPress={() => press(choice)}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
      {actions.length > 0 ? <div className="assistant-card-actions">{actions.map(button)}</div> : null}
    </div>
  );
}
