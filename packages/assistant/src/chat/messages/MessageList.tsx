import { useMemo, type CSSProperties } from 'react';
import { IconButton } from '../../ui/IconButton';
import { MessageAskContext, type AskQuestion } from './message-ask';
import {
  MessageSettingsContext,
  resolveMessageListSettings,
  type MessageListSettingsInput,
} from './message-list-settings';
import type { ChatMessage } from './message-types';
import { MessageRow } from './MessageRow';
import { useStickToBottom } from './use-stick-to-bottom';
import './messages.css';

export type MessageListProps = {
  messages: readonly ChatMessage[];
  streamingId?: string;
  settings?: MessageListSettingsInput;
  onAsk?: AskQuestion;
  'data-testid'?: string;
};

export function MessageList({ messages, streamingId, settings, onAsk, 'data-testid': testId = 'message-list' }: MessageListProps) {
  const resolved = useMemo(() => resolveMessageListSettings(settings), [settings]);
  const { labels } = resolved;
  const { scroller, content, away, unseen, onScroll, toBottom } = useStickToBottom(messages.length, resolved.bottomSlackPx, messages);
  const rowSize = useMemo(() => ({ '--assistant-row-size': resolved.rowSizeGuess }) as CSSProperties, [resolved.rowSizeGuess]);
  return (
    <MessageSettingsContext.Provider value={resolved}>
      <div className="assistant-messages" data-testid={`${testId}-frame`}>
        <div
          ref={scroller}
          className="assistant-messages-scroll"
          role="log"
          aria-label={labels.list}
          aria-busy={streamingId ? true : undefined}
          tabIndex={0}
          data-testid={testId}
          style={rowSize}
          onScroll={onScroll}
        >
          <MessageAskContext.Provider value={onAsk ?? null}>
            <div ref={content} className="assistant-messages-content">
              {messages.map((message) => (
                <MessageRow key={message.id} message={message} streaming={message.id === streamingId} />
              ))}
            </div>
          </MessageAskContext.Provider>
        </div>
        {away ? (
          <div className="assistant-newest" data-view-floater="">
            <IconButton
              icon="arrow-down"
              aria-label={labels.goToNewest(unseen)}
              data-testid={`${testId}-newest`}
              onPress={toBottom}
            />
            {unseen > 0 ? (
              <span className="assistant-newest-count" aria-hidden="true" data-testid={`${testId}-newest-count`}>
                {unseen}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </MessageSettingsContext.Provider>
  );
}
