import { IconButton } from '../../ui/IconButton';
import { CopyButton } from './CopyButton';
import { ImageChips } from './ImageChips';
import { MarkdownText } from './MarkdownText';
import { useMessageActions } from './message-actions';
import { useMessageSettings } from './message-list-settings';
import type { MessageBodyProps } from './message-types';
import { MessageSources } from './MessageSources';
import { MessageTime } from './MessageTime';

export function AnswerMessage({ message, streaming }: MessageBodyProps) {
  const { labels, showModelLine } = useMessageSettings();
  const { onFeedback, onAnswerAgain } = useMessageActions();
  const model = showModelLine ? message.model : undefined;
  const rate = (helpful: boolean): void => onFeedback?.(message.id, message.helpful === helpful ? null : helpful);
  return (
    <div className="assistant-answer" data-testid="assistant-message" aria-busy={streaming || undefined}>
      <ImageChips images={message.images} />
      <MarkdownText text={message.text} />
      <MessageSources sources={message.sources} />
      {message.stopped ? (
        <p className="assistant-stopped" data-testid="message-stopped">
          {labels.stopped}
        </p>
      ) : null}
      {streaming ? null : (
        <div className="assistant-actions" data-testid="message-actions">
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
      )}
    </div>
  );
}
