import { useMemo, type CSSProperties } from 'react';
import { IconButton } from '../../ui/IconButton';
import { MessageActionsContext, type MessageActions } from './message-actions';
import { MessageAskContext, type AskQuestion } from './message-ask';
import { MessageCardsContext, type RenderCards } from './message-cards';
import { MessageSettingsContext, useResolvedSettings, type MessageListSettingsInput } from './message-list-settings';
import type { ChatMessage } from './message-types';
import { MessageRow } from './MessageRow';
import { useStickToBottom } from './use-stick-to-bottom';
import { WaitingLine } from './WaitingLine';
import '../window/window-tokens.css';
import './window-look.css';
import './messages.css';

const NO_ACTIONS: MessageActions = {};

export type MessageListProps = {
  messages: readonly ChatMessage[];
  streamingId?: string;
  settings?: MessageListSettingsInput;
  onAsk?: AskQuestion;
  actions?: MessageActions;
  renderCards?: RenderCards;
  waiting?: string;
  'data-testid'?: string;
};

export function MessageList({ messages, streamingId, settings, onAsk, actions, renderCards, waiting, 'data-testid': testId = 'message-list' }: MessageListProps) {
  const resolved = useResolvedSettings(settings);
  const { labels } = resolved;
  const { scroller, content, away, unseen, onScroll, toBottom } = useStickToBottom(messages.length, resolved.bottomSlackPx, messages);
  const rowSize = useMemo(() => ({ '--assistant-row-size': resolved.rowSizeGuess }) as CSSProperties, [resolved.rowSizeGuess]);
  return (
    <MessageSettingsContext.Provider value={resolved}>
      <div className="assistant-messages" data-look={resolved.look === 'classic' ? undefined : resolved.look} data-testid={`${testId}-frame`}>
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
          <MessageActionsContext.Provider value={actions ?? NO_ACTIONS}>
          <MessageAskContext.Provider value={onAsk ?? null}>
          <MessageCardsContext.Provider value={renderCards ?? null}>
            <div ref={content} className="assistant-messages-content">
              {messages.map((message) => (
                <MessageRow key={message.id} message={message} streaming={message.id === streamingId} />
              ))}
              {waiting === undefined ? null : <WaitingLine text={waiting} data-testid={`${testId}-waiting`} />}
            </div>
          </MessageCardsContext.Provider>
          </MessageAskContext.Provider>
          </MessageActionsContext.Provider>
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
