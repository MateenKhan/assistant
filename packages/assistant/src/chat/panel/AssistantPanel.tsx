import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { ColourRole, ThemeMode } from '../../config/assistant-config';
import { ThemeScope } from '../../theme/ThemeScope';
import { IconButton } from '../../ui/IconButton';
import { Composer, type ComposerMessage, type LastAnswer } from '../composer/Composer';
import { COMPOSER_DEFAULTS, type ComposerSettings, type MentionItem, type ModelInfo } from '../composer/composer-settings';
import { useAttachments } from '../composer/use-attachments';
import { SearchResults } from '../search/SearchResults';
import { usePanelSearch, type PanelSearch } from '../search/use-panel-search';
import { createConversationStore, type ConversationState } from './conversation-store';
import { PanelNotice } from './PanelNotice';
import { stateFor, type PanelStateName } from './panel-states';
import { useOnline } from './use-online';
import './panel.css';

export type MessagesView = Pick<ConversationState, 'messages' | 'streaming' | 'status' | 'model'>;

export type AssistantPanelProps = {
  transport: ChatTransport;
  renderMessages: (view: MessagesView) => ReactNode;
  settings?: Partial<ComposerSettings>;
  mentions?: readonly MentionItem[];
  model?: ModelInfo;
  mode?: ThemeMode;
  colours?: Partial<Record<ColourRole, string>>;
  onSignIn?: () => void;
  search?: PanelSearch;
  className?: string;
  'data-testid'?: string;
};

function describe(message: ComposerMessage): { text: string; attachments: string[]; mentions: string[] } {
  return {
    text: message.text,
    attachments: message.attachments.map((item) => item.name),
    mentions: message.mentions.map((item) => item.name),
  };
}

const BUSY = new Set<ConversationState['status']>(['sending', 'streaming']);

function lastUserWords(messages: ConversationState['messages']): string | undefined {
  for (let at = messages.length - 1; at >= 0; at -= 1) if (messages[at]!.role === 'user') return messages[at]!.content;
  return undefined;
}

export function AssistantPanel({
  transport,
  renderMessages,
  settings,
  mentions,
  model,
  mode,
  colours,
  onSignIn,
  search,
  className,
  'data-testid': testId = 'assistant-panel',
}: AssistantPanelProps) {
  const store = useMemo(() => createConversationStore(transport), [transport]);
  const messages = useStore(store, (state) => state.messages);
  const streaming = useStore(store, (state) => state.streaming);
  const status = useStore(store, (state) => state.status);
  const problem = useStore(store, (state) => state.problem);
  const chosenModel = useStore(store, (state) => state.model);
  const resolved = useMemo<ComposerSettings>(() => ({ ...COMPOSER_DEFAULTS, ...settings }), [settings]);
  const attachments = useAttachments(resolved);
  const online = useOnline();
  const [dismissed, setDismissed] = useState<typeof problem>(null);
  const [dragging, setDragging] = useState(false);
  const finder = usePanelSearch(search);
  const searchHint = finder?.on ? finder.settings.labels.hint : null;
  const composerSettings = useMemo<ComposerSettings>(
    () => (searchHint ? { ...resolved, placeholder: searchHint } : resolved),
    [resolved, searchHint],
  );

  const shownProblem = problem && problem !== dismissed ? problem : null;
  const notice: PanelStateName | null = !online ? 'offline' : shownProblem ? stateFor(shownProblem.code) : null;
  const fallbackQuery = finder?.fallbackFor(!online ? 'offline' : shownProblem?.code, lastUserWords(messages)) ?? null;
  const lastAnswer = useMemo<LastAnswer | undefined>(() => {
    if (streaming) return { id: streaming.id, text: streaming.content, done: false };
    const last = messages[messages.length - 1];
    return last?.role === 'assistant' ? { id: last.id, text: last.content, done: true } : undefined;
  }, [messages, streaming]);
  const view = useMemo<MessagesView>(
    () => ({ messages, streaming, status, model: chosenModel }),
    [messages, streaming, status, chosenModel],
  );

  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragging(false);
    attachments.add(Array.from(event.dataTransfer.files));
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    if (!dragging) setDragging(true);
  };

  const onSend = (message: ComposerMessage): void => {
    if (finder?.on) {
      finder.ask(message.text);
      return;
    }
    finder?.forget();
    void store.getState().send(describe(message));
  };

  const noticeElement = notice ? (
    <PanelNotice
      state={notice}
      resetsAt={shownProblem?.resetsAt}
      onSignIn={onSignIn}
      onRetry={() => void store.getState().retryLast()}
      onDismiss={() => setDismissed(problem)}
      data-testid={`${testId}-notice`}
    />
  ) : null;
  const searchQuery = finder?.query ?? fallbackQuery;

  return (
    <ThemeScope data-testid={testId} mode={mode} colours={colours} className={className ? `assistant-panel ${className}` : 'assistant-panel'}>
      <div
        className="assistant-panel-body"
        data-testid={`${testId}-drop`}
        data-dragging={dragging || undefined}
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <div className="assistant-panel-messages" data-testid={`${testId}-messages`} aria-live="polite">
          {renderMessages(view)}
          {fallbackQuery && !finder?.query ? noticeElement : null}
          {fallbackQuery && !finder?.query ? (
            <p className="assistant-search-note" data-testid={`${testId}-search-note`}>
              {finder?.settings.labels.fallbackIntro}
            </p>
          ) : null}
          {finder && searchQuery ? (
            <SearchResults
              index={finder.index}
              query={searchQuery}
              settings={finder.settings}
              onOpen={search?.onOpen}
              data-testid={`${testId}-search`}
            />
          ) : null}
        </div>
        {fallbackQuery && !finder?.query ? null : noticeElement}
        {finder ? (
          <div className="assistant-search-toggle" data-testid={`${testId}-search-bar`}>
            <IconButton
              icon="search"
              aria-label={finder.settings.labels.toggle}
              pressed={finder.on}
              tone={finder.on ? 'accent' : 'plain'}
              data-testid={`${testId}-search-toggle`}
              onPress={finder.toggle}
            />
          </div>
        ) : null}
        <Composer
          settings={composerSettings}
          busy={BUSY.has(status)}
          attachments={attachments}
          mentions={mentions}
          model={model}
          lastAnswer={lastAnswer}
          onSend={onSend}
          onStop={() => store.getState().stop()}
          data-testid={`${testId}-composer`}
        />
      </div>
    </ThemeScope>
  );
}
