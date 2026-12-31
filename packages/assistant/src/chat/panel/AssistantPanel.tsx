import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { ProviderControlInput } from '../composer/ProviderControl';
import { createApprovalSession, type ActionApprovals } from '../../actions/action-approvals';
import { ApprovalPicker } from '../composer/ApprovalPicker';
import type { SelectionInput } from '../../actions/selection';
import type { ActionHost } from '../../actions/apply-session';
import { useStore } from 'zustand';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { ColourRole, ThemeMode } from '../../config/assistant-config';
import { useChatWords } from '../../chat-language/use-chat-words';
import type { LanguageFile } from '../../language/language-file';
import { LanguageScope } from '../../language/LanguageScope';
import { ThemeScope } from '../../theme/ThemeScope';
import { IconButton } from '../../ui/IconButton';
import { Composer, type ComposerMessage, type LastAnswer } from '../composer/Composer';
import { resolveComposerSettings, type ComposerSettings, type LoadMentions, type MentionItem, type ModelInfo } from '../composer/composer-settings';
import type { MessageActions } from '../messages/message-actions';
import { ChatWindow, type WindowDropZone } from '../window/ChatWindow';
import { ContextRing } from '../window/ContextRing';
import type { ChatResizeOptions } from '../window/ChatResizeHandle';
import type { WindowSize } from '../window/WindowHeader';
import { resolveWindowSettings, type WindowSettingsInput } from '../window/window-settings';
import { useAttachments } from '../composer/use-attachments';
import { SearchResults } from '../search/SearchResults';
import { usePanelSearch, type PanelSearch } from '../search/use-panel-search';
import type { ChangeCardsSettingsInput } from '../changes/change-cards-settings';
import type { ChangeFocus } from '../changes/change-types';
import type { AiSettingsProps } from '../settings/AiSettings';
import { resolveAiSettings } from '../settings/ai-settings-config';
import { mediaKindsOf, type MediaKind } from '../../media/media-kinds';
import { ModelChoice } from '../models/ModelChoice';
import { useModelChoice } from '../models/use-model-choice';
import type { ActionInput } from '../../actions/action-input';
import type { ActionRecognition } from '../../actions/action-recognition';
import { createConversationStore, type ConversationState, type ParseWithoutAI } from './conversation-store';
import { PanelNotice } from './PanelNotice';
import { resolvePanelSettings, type PanelSettingsInput } from './panel-settings';
import { stateFor, type PanelStateName } from './panel-states';
import { SettingsSheet } from './SettingsSheet';
import { usePanelChanges, type RenderChanges } from './PanelChanges';
import { useOnline } from './use-online';
import type { PanelChatsState } from './panel-chats';
import { type FeedbackOptions, usePanelWindow } from './use-panel-window';
import './panel.css';

export type MessagesView = Pick<ConversationState, 'messages' | 'streaming' | 'status' | 'model'> & {
  renderChanges: RenderChanges;
  ask: (question: string) => void;
  window: boolean;
  actions: MessageActions;
  waiting: string | undefined;
};

export type PanelWindowInput = FeedbackOptions & {
  settings?: WindowSettingsInput;
  chats?: StoreApi<PanelChatsState>;
  context?: number;
  banner?: ReactNode;
  loadMentions?: LoadMentions;
  onClose?: () => void;
  onSize?: (size: WindowSize) => void;
  resize?: ChatResizeOptions;
};

const SAVING_LABEL: Readonly<Record<string, 'storageFull' | 'storageUnavailable' | 'picturesLeftOut' | undefined>> = {
  full: 'storageFull',
  unavailable: 'storageUnavailable',
  'no-pictures': 'picturesLeftOut',
};

const WINDOW_COMPOSER: Partial<ComposerSettings> = { look: 'window', showAttach: true, showMention: true, enterOnTouch: 'newline' };

export type AssistantPanelProps = {
  approvals?: ActionApprovals;
  selection?: SelectionInput;
  providerControl?: ProviderControlInput | false;
  transport: ChatTransport;
  renderMessages: (view: MessagesView) => ReactNode;
  settings?: Partial<ComposerSettings>;
  mentions?: readonly MentionItem[];
  model?: ModelInfo;
  mode?: ThemeMode;
  colours?: Partial<Record<ColourRole, string>>;
  onSignIn?: () => void;
  search?: PanelSearch;
  actionHost?: ActionHost;
  onFocusChange?: ChangeFocus;
  changeCards?: ChangeCardsSettingsInput;
  parseWithoutAI?: ParseWithoutAI;
  actionInputs?: readonly ActionInput[];
  actionRecognition?: ActionRecognition;
  aiSettings?: AiSettingsProps;
  panel?: PanelSettingsInput;
  window?: PanelWindowInput;
  languages?: readonly LanguageFile[];
  className?: string;
  'data-testid'?: string;
};

function describe(message: ComposerMessage) {
  return {
    text: message.text,
    ...(message.selection && { selection: message.selection }),
    attachments: message.attachments.map((item) => item.name),
    mentions: message.mentions.map((item) => item.name),
    files: message.attachments.map((item) => ({
      name: item.name,
      size: item.size ?? item.file.size,
      type: item.type ?? item.file.type,
      file: item.file,
      ...(item.showOnly ? { showOnly: true } : {}),
      ...(item.previewUrl ? { previewUrl: item.previewUrl } : {}),
    })),
    pages: message.mentions.map((item) => item.id),
  };
}

const NO_KINDS: readonly MediaKind[] = [];

function kindsAsked(messages: ConversationState['messages']): MediaKind[] {
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const kept = (messages[at]!.files ?? []).filter((file) => file.file !== undefined && !file.showOnly);
    if (kept.length > 0) return mediaKindsOf(kept.map((file) => file.type ?? file.file?.type ?? ''));
  }
  return [];
}

const BUSY = new Set<ConversationState['status']>(['sending', 'streaming']);

function lastUserWords(messages: ConversationState['messages']): string | undefined {
  for (let at = messages.length - 1; at >= 0; at -= 1) if (messages[at]!.role === 'user') return messages[at]!.content;
  return undefined;
}

export function AssistantPanel({ languages, ...panel }: AssistantPanelProps) {
  return (
    <LanguageScope languages={languages}>
      <PanelInLanguage {...panel} />
    </LanguageScope>
  );
}

function PanelInLanguage({
  transport,
  renderMessages,
  selection,
  approvals,
  providerControl,
  settings,
  mentions,
  model,
  mode,
  colours,
  onSignIn,
  search,
  actionHost,
  onFocusChange,
  changeCards,
  parseWithoutAI,
  actionInputs,
  actionRecognition,
  aiSettings,
  panel,
  window: windowInput,
  className,
  'data-testid': testId = 'assistant-panel',
}: Omit<AssistantPanelProps, 'languages'>) {
  const words = useChatWords();
  const ownStore = useMemo(
    () => createConversationStore(transport, { parseWithoutAI, actionInputs, actionRecognition }),
    [transport, parseWithoutAI, actionInputs, actionRecognition],
  );
  const panelSettings = useMemo(() => resolvePanelSettings(panel, words), [panel, words]);
  const badge = panelSettings.branding === true ? (
    <a className="assistant-brand-link" data-testid={testId + '-branding'} href="https://assistant.jugaaadi.com/" rel="nofollow noopener noreferrer" target="_blank">{words.say('branding.poweredBy')}</a>
  ) : null;
  const { labels } = panelSettings;
  const windowSettings = useMemo(() => resolveWindowSettings(windowInput?.settings, words), [windowInput?.settings, words]);
  const windowed = usePanelWindow(windowInput?.chats, ownStore, windowSettings.labels, windowInput);
  const store = windowed.store;
  const approvalSession = useMemo(() => approvals && createApprovalSession(approvals), [store, approvals]);
  useEffect(() => () => approvalSession?.invalidate(), [approvalSession]);
  const approvalTool = approvalSession ? <ApprovalPicker session={approvalSession} testId={testId + '-approvals'} /> : null;
  const renderChanges = usePanelChanges({ selection: selection?.item, actionHost, onFocusChange, changeCards, labels });
  const [sheetOpen, setSheetOpen] = useState(false);
  const settingsButton = useRef<HTMLSpanElement>(null);
  const messages = useStore(store, (state) => state.messages);
  const streaming = useStore(store, (state) => state.streaming);
  const status = useStore(store, (state) => state.status);
  const problem = useStore(store, (state) => state.problem);
  const chosenModel = useStore(store, (state) => state.model);
  const inWindow = windowInput !== undefined;
  const chosenVoice = aiSettings?.settings?.voice;
  const resolved = useMemo<ComposerSettings>(
    () => resolveComposerSettings({ ...(inWindow ? WINDOW_COMPOSER : {}), ...chosenVoice, ...settings }, words),
    [settings, inWindow, chosenVoice, words],
  );
  const sheetSettings = useMemo<AiSettingsProps | undefined>(
    () =>
      aiSettings && resolved.dictationOnly
        ? { ...aiSettings, settings: { ...aiSettings.settings, voice: { ...chosenVoice, dictationOnly: true } } }
        : aiSettings,
    [aiSettings, chosenVoice, resolved.dictationOnly],
  );
  const attachments = useAttachments(resolved);
  const ownKeys = useMemo(() => resolveAiSettings(aiSettings?.settings), [aiSettings?.settings]);
  const choosing = aiSettings !== undefined && ownKeys.chooseInChat && ownKeys.payWith === 'own-key';
  const keptFiles = transport.reads?.blobs === true;
  const kinds = useMemo<readonly MediaKind[]>(() => {
    if (!choosing) return NO_KINDS;
    const added = attachments.attachments.filter((item) => !item.showOnly).map((item) => item.type ?? item.file.type);
    if (added.length > 0) return mediaKindsOf(added);
    return keptFiles ? kindsAsked(messages) : NO_KINDS;
  }, [choosing, attachments.attachments, keptFiles, messages]);
  const choice = useModelChoice(choosing ? aiSettings.vault : null, ownKeys, kinds);
  const refreshChoice = choice.refresh;
  useEffect(() => {
    if (!sheetOpen) refreshChoice();
  }, [sheetOpen, refreshChoice]);
  const modelChoice =
    choosing && choice.value ? (
      <ModelChoice options={choice.options} value={choice.value} onChoose={choice.choose} data-testid={`${testId}-model`} />
    ) : choosing && choice.noKeys && panelSettings.showSettings ? (
      <IconButton
        icon="key"
        tone="accent"
        aria-label={words.say('models.add-key')}
        data-testid={`${testId}-add-key`}
        onPress={() => setSheetOpen(true)}
      />
    ) : null;
  const usage = useStore(store, (state) => state.usage);
  const source = providerControl ?? (choosing ? choice.value ?? chosenModel : chosenModel);
  const same = source && source.provider === chosenModel?.provider && source.model === chosenModel.model;
  const reset = problem?.resetsAt ? Date.parse(problem.resetsAt) : undefined;
  const provider = source ? {
    ...(same && usage ? usage : {}),
    ...(same && reset ? { limits: [{ label: words.say('provider.retry'), resetsAt: reset }] } : {}),
    ...source,
  } : undefined;
  const modelNote = choice.missing ? words.say(`models.no-reader.${choice.missing.kind}`, { names: choice.missing.names }) : null;
  const online = useOnline();
  const [dismissed, setDismissed] = useState<typeof problem>(null);
  const [dragging, setDragging] = useState(false);
  const finder = usePanelSearch(search, words);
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
  const ask = useCallback((question: string) => void store.getState().send({ text: question, ...(selection && { selection: selection.item }) }), [store, selection]);
  const waiting = status === 'sending' && (streaming === null || streaming.content === '') ? labels.waiting : undefined;
  const view = useMemo<MessagesView>(
    () => ({ messages, streaming, status, model: chosenModel, renderChanges, ask, window: inWindow, actions: windowed.actions, waiting }),
    [messages, streaming, status, chosenModel, renderChanges, ask, inWindow, windowed.actions, waiting],
  );
  const lastQuestion = useCallback(() => lastUserWords(store.getState().messages), [store]);

  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDragging(false);
    if (resolved.allowFiles) attachments.add(Array.from(event.dataTransfer.files));
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    if (!dragging && resolved.allowFiles) setDragging(true);
  };

  const dropZone: WindowDropZone = { 'data-dragging': dragging || undefined, onDragOver, onDragLeave: () => setDragging(false), onDrop };

  const onSend = (message: ComposerMessage): void => {
    if (finder?.on) {
      finder.ask(message.text);
      return;
    }
    finder?.forget();
    const approval = !message.attachments.length && !message.mentions.length ? approvalSession?.ticket() : undefined;
    void store.getState().send({ ...describe(message), ...(approval && { approval }) });
  };

  const showSettings = panelSettings.showSettings && (aiSettings !== undefined || (inWindow && !!provider));
  const noticeElement = notice ? (
    <PanelNotice
      state={notice}
      resetsAt={shownProblem?.resetsAt}
      onSignIn={onSignIn}
      onOpenSettings={showSettings ? () => setSheetOpen(true) : undefined}
      onRetry={() => void store.getState().retryLast()}
      onDismiss={() => setDismissed(problem)}
      data-testid={`${testId}-notice`}
    />
  ) : null;
  const searchQuery = finder?.query ?? fallbackQuery;
  useEffect(() => {
    if (!showSettings) setSheetOpen(false);
  }, [showSettings]);
  const closeSheet = (): void => {
    setSheetOpen(false);
    requestAnimationFrame(() => settingsButton.current?.querySelector('button')?.focus());
  };

  if (windowInput) {
    const showsResults = fallbackQuery && !finder?.query;
    return (
      <ChatWindow
        {...windowed.shell}
        settings={windowInput.settings}
        mode={mode}
        colours={colours}
        className={className}
        data-testid={testId}
        empty={messages.length === 0 && streaming === null && !searchQuery}
        banner={
          windowInput.banner || windowed.saving !== 'saved' ? (
            <>
              {windowInput.banner}
              {windowed.saving === 'saved' ? null : (
                <p className="assistant-panel-saving" role="status" data-testid={`${testId}-saving`} data-state={windowed.saving}>
                  {SAVING_LABEL[windowed.saving] ? labels[SAVING_LABEL[windowed.saving]!] : null}
                </p>
              )}
            </>
          ) : null
        }
        notice={
          showsResults && !finder ? null : (
            <>
              {showsResults ? null : noticeElement}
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
            </>
          )
        }
        overlay={
          showSettings && sheetOpen ? (
            <SettingsSheet settings={sheetSettings} provider={provider} labels={labels} onClose={closeSheet} data-testid={`${testId}-sheet`} />
          ) : null
        }
        dropZone={dropZone}
        onOpenSettings={showSettings ? () => setSheetOpen(true) : undefined}
        onClose={windowInput.onClose}
        onSize={windowInput.onSize}
        resize={windowInput.resize}
        onAsk={ask}
        composer={<>
          <Composer
            settings={composerSettings}
            busy={BUSY.has(status)}
            attachments={attachments}
            mentions={mentions}
            loadMentions={windowInput.loadMentions}
            selection={finder?.on ? undefined : selection}
            providerControl={provider}
            model={model}
            lastAnswer={lastAnswer}
            modelChoice={modelChoice}
            note={modelNote}
            tools={<>{approvalTool}<ContextRing value={windowInput.context ?? windowed.context} /></>}
            drafts={windowed.drafts}
            lastQuestion={lastQuestion}
            session={store}
            onSend={onSend}
            onStop={() => store.getState().stop()}
            data-testid={`${testId}-composer`}
          />
          {badge}
        </>}
      >
        <div
          className="assistant-panel-messages assistant-panel-window-messages"
          data-testid={`${testId}-messages`}
          aria-live="polite"
        >
          {renderMessages(view)}
          {showsResults ? noticeElement : null}
          {showsResults ? (
            <p className="assistant-search-note" data-testid={`${testId}-search-note`}>
              {finder?.settings.labels.fallbackIntro}
            </p>
          ) : null}
          {finder && searchQuery ? (
            <SearchResults index={finder.index} query={searchQuery} settings={finder.settings} onOpen={search?.onOpen} data-testid={`${testId}-search`} />
          ) : null}
        </div>
      </ChatWindow>
    );
  }

  return (
    <ThemeScope data-testid={testId} mode={mode} colours={colours} className={className ? `assistant-panel ${className}` : 'assistant-panel'}>
      <div
        className="assistant-panel-body"
        data-testid={`${testId}-drop`}
        {...dropZone}
      >
        {showSettings ? (
          <div className="assistant-panel-header" data-testid={`${testId}-header`}>
            <span ref={settingsButton} className="assistant-panel-header-slot">
              <IconButton
                icon="settings"
                aria-label={labels.openSettings}
                pressed={sheetOpen}
                data-testid={`${testId}-settings`}
                onPress={() => setSheetOpen(true)}
              />
            </span>
          </div>
        ) : null}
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
          selection={finder?.on ? undefined : selection}
          providerControl={provider}
          model={model}
          lastAnswer={lastAnswer}
          modelChoice={modelChoice}
          note={modelNote}
          tools={approvalTool}
          session={store}
          onSend={onSend}
          onStop={() => store.getState().stop()}
          data-testid={`${testId}-composer`}
        />
        {badge}
      </div>
      {showSettings && sheetOpen && sheetSettings ? (
        <SettingsSheet settings={sheetSettings} labels={labels} onClose={closeSheet} data-testid={`${testId}-sheet`} />
      ) : null}
    </ThemeScope>
  );
}
