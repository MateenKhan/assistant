import { IconButton } from '../../ui/IconButton';
import { CopyButton } from './CopyButton';
import { type MessageActions, useMessageActions } from './message-actions';
import { useMessageSettings } from './message-list-settings';
import type { ChatMessage } from './message-types';
import { MessageTime } from './MessageTime';

export type AnswerActionsProps = {
  message: Pick<ChatMessage, 'id' | 'text' | 'model' | 'at' | 'helpful' | 'stopped'>;
  actions?: MessageActions;
  'data-testid'?: string;
};

export function AnswerActions({ message, actions, 'data-testid': testId = 'message-actions' }: AnswerActionsProps) {
  const { labels, showModelLine } = useMessageSettings();
  const shared = useMessageActions();
  const { onFeedback, onAnswerAgain } = actions ?? shared;
  const model = showModelLine ? message.model : undefined;
  const rate = (helpful: boolean): void => onFeedback?.(message.id, message.helpful === helpful ? null : helpful);
  return (
    <div className="assistant-actions" data-testid={testId}>
      <CopyButton aria-label={labels.copyMessage} data-testid="message-copy" text={() => message.text} />
      {onAnswerAgain ? (
        <IconButton
          icon="refresh"
          size="small"
          aria-label={message.stopped ? labels.tryAgain : labels.answerAgain}
          data-testid="message-again"
          onPress={() => onAnswerAgain(message.id)}
        />
      ) : null}
      {onFeedback ? (
        <>
          <IconButton
            icon="thumb-up"
            size="small"
            pressed={message.helpful === true}
            aria-label={labels.helpful}
            data-testid="message-helpful"
            onPress={() => rate(true)}
          />
          <IconButton
            icon="thumb-down"
            size="small"
            pressed={message.helpful === false}
            aria-label={labels.notHelpful}
            data-testid="message-not-helpful"
            onPress={() => rate(false)}
          />
        </>
      ) : null}
      {model ? (
        <span className="assistant-time" data-testid="message-model">
          {model.name}
        </span>
      ) : null}
      <MessageTime at={message.at} />
    </div>
  );
}
