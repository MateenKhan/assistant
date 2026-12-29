import { useChatWords } from '../../chat-language/use-chat-words';
import { IconButton } from '../../ui/IconButton';
import { CopyButton } from './CopyButton';
import { type MessageActions, useMessageActions } from './message-actions';
import { useMessageSettings } from './message-list-settings';
import type { ChatMessage } from './message-types';
import { MessageTime } from './MessageTime';

export type AnswerActionsProps = {
  message: Pick<ChatMessage, 'id' | 'text' | 'model' | 'at' | 'helpful' | 'helpfulNote' | 'stopped'>;
  feedbackOnly?: boolean;
  actions?: MessageActions;
  'data-testid'?: string;
};

export function AnswerActions({ message, actions, feedbackOnly, 'data-testid': testId = 'message-actions' }: AnswerActionsProps) {
  const { say } = useChatWords();
  const { labels, showModelLine } = useMessageSettings();
  const shared = useMessageActions();
  const { onFeedback, onAnswerAgain, feedbackBusy, retryOnDownvote, feedbackReasons, feedbackFailedId } = actions ?? shared;
  const model = showModelLine ? message.model : undefined;
  const rate = (helpful: boolean): void => onFeedback?.(message.id, message.helpful === helpful ? null : helpful);
  return (
    <div className="assistant-actions" data-testid={testId}>
      {feedbackOnly ? <small>{say('feedback.prompt')}</small> : (
        <CopyButton aria-label={labels.copyMessage} data-testid="message-copy" text={() => message.text} />
      )}
      {!feedbackOnly && onAnswerAgain ? (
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
            aria-label={retryOnDownvote && message.helpful !== false ? say('feedback.retryLabel', { vote: labels.notHelpful }) : labels.notHelpful}
            disabledReason={feedbackBusy && message.helpful !== false ? say('feedback.wait') : undefined}
            data-testid="message-not-helpful"
            onPress={() => rate(false)}
          />
          {feedbackFailedId === message.id ? <small role="status">{say('feedback.local')}</small> : null}
          {message.helpful === false && feedbackReasons?.length ? (
            <select
              aria-label={say('feedback.reason')}
              data-testid="message-feedback-reason"
              value={message.helpfulNote ?? ''}
              onChange={event => onFeedback(message.id, false, event.currentTarget.value)}
            >
              <option value="">{say('feedback.optional')}</option>
              {feedbackReasons.map(reason => <option key={reason} value={reason}>{reason}</option>)}
            </select>
          ) : null}
        </>
      ) : null}
      {model ? (
        <span className="assistant-time" data-testid="message-model">
          {model.name}
        </span>
      ) : null}
      {!feedbackOnly && <MessageTime at={message.at} />}
    </div>
  );
}
