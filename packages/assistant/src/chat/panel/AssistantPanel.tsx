import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { ColourRole, ThemeMode } from '../../config/assistant-config';
import { ThemeScope } from '../../theme/ThemeScope';
import { Composer, type ComposerMessage } from '../composer/Composer';
import { COMPOSER_DEFAULTS, type ComposerSettings, type MentionItem, type ModelInfo } from '../composer/composer-settings';
import { useAttachments } from '../composer/use-attachments';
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

export function AssistantPanel({
  transport,
  renderMessages,
  settings,
  mentions,
  model,
  mode,
  colours,
  onSignIn,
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

  const shownProblem = problem && problem !== dismissed ? problem : null;
  const notice: PanelStateName | null = !online ? 'offline' : shownProblem ? stateFor(shownProblem.code) : null;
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
        </div>
        {notice ? (
          <PanelNotice
            state={notice}
            resetsAt={shownProblem?.resetsAt}
            onSignIn={onSignIn}
            onRetry={() => void store.getState().retryLast()}
            onDismiss={() => setDismissed(problem)}
            data-testid={`${testId}-notice`}
          />
        ) : null}
        <Composer
          settings={resolved}
          busy={BUSY.has(status)}
          attachments={attachments}
          mentions={mentions}
          model={model}
          onSend={(message) => void store.getState().send(describe(message))}
          onStop={() => store.getState().stop()}
          data-testid={`${testId}-composer`}
        />
      </div>
    </ThemeScope>
  );
}

