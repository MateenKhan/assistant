import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { useAskQuestion } from './message-ask';
import { useMessageSettings } from './message-list-settings';
import type { MessageBodyProps } from './message-types';
import { MessageCards } from './MessageCards';
import { MessageSources } from './MessageSources';

export function NoticeMessage({ message, streaming }: MessageBodyProps) {
  const { labels } = useMessageSettings();
  const ask = useAskQuestion();
  const suggestions = message.notice?.suggestions ?? [];
  return (
    <div className="assistant-notice-reply" data-testid="notice-message" data-reason={message.notice?.reason}>
      <p className="assistant-notice-text" data-testid="notice-text">
        <Icon name="info" size={16} />
        <span>{message.text}</span>
      </p>
      {suggestions.length > 0 ? (
        <ul className="assistant-suggestions" data-testid="notice-suggestions">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion} className="assistant-suggestion" data-testid={`notice-suggestion-${index}`}>
              <span className="assistant-suggestion-text">{suggestion}</span>
              {ask ? (
                <IconButton
                  icon="send"
                  size="small"
                  aria-label={labels.ask(suggestion)}
                  data-testid={`notice-suggestion-${index}-ask`}
                  onPress={() => ask(suggestion)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <MessageCards message={message} streaming={streaming} />
      <MessageSources sources={message.sources} />
    </div>
  );
}
