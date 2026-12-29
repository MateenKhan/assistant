import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DraftKeeper } from '../composer/composer-settings';
import type { MessageActions } from '../messages/message-actions';
import type { ChatWindowProps } from '../window/ChatWindow';
import type { WindowInfo } from '../window/InfoSheet';
import { saveFile, type SavedFile } from '../window/save-file';
import type { WindowLabels } from '../window/window-settings';
import type { ConversationState, PanelMessage } from './conversation-store';
import type { PanelChatInfo, PanelChatsState, PanelSaving } from './panel-chats';

/** Sent only on explicit votes. No attachments, selection payloads or unrelated turns. */
export type ResponseFeedback = Readonly<{
  messageId: string;
  request: string;
  response: string;
  source: 'local' | 'model' | 'unknown';
  helpful: boolean | null;
  reason?: string;
}>;

export type FeedbackOptions = {
  onFeedback?: MessageActions['onFeedback'];
  /** Opt in to receiving the rated question and answer, including vote changes and withdrawals. */
  onResponseFeedback?: (feedback: ResponseFeedback) => void | Promise<void>;
  /** Supply the text of custom cards which are rendered by the host. */
  feedbackText?: (message: PanelMessage) => string | undefined;
  /** A negative vote starts a fresh model turn. Off by default. */
  retryOnDownvote?: boolean;
  feedbackReasons?: readonly string[];
};

export type PanelWindowParts = {
  readonly store: StoreApi<ConversationState>;
  readonly shell: Pick<
    ChatWindowProps,
    'chats' | 'activeId' | 'busyIds' | 'info' | 'onOpen' | 'onNew' | 'onRename' | 'onPin' | 'onDelete' | 'onClear' | 'onExport' | 'onOpenInfo'
  >;
  readonly drafts: DraftKeeper | undefined;
  readonly actions: MessageActions;
  readonly context: number | undefined;
  readonly saving: PanelSaving['state'] | 'no-pictures';
};

type InfoLabels = Pick<WindowLabels, 'infoTokens' | 'infoCost'>;

const NO_CHATS: StoreApi<PanelChatsState> = createStore<PanelChatsState>()(() => ({
  chats: [],
  activeId: null,
  active: null,
  newChat: () => '',
  open: () => undefined,
  rename: () => undefined,
  pin: () => undefined,
  remove: () => undefined,
  clear: () => undefined,
  undoLast: () => undefined,
}));

function summaryText(summary: PanelChatInfo['summary']): string | null {
  if (!summary) return null;
  return typeof summary === 'string' ? summary : summary.text;
}

export function windowInfo(info: PanelChatInfo, labels: InfoLabels): WindowInfo {
  const more: { label: string; value: string }[] = [];
  if (info.tokens) more.push({ label: labels.infoTokens, value: `${info.tokens.in} / ${info.tokens.out}` });
  if (info.cost) more.push({ label: labels.infoCost, value: `${info.cost.amount} ${info.cost.currency}` });
  return {
    name: info.name,
    title: info.title,
    summary: summaryText(info.summary),
    models: info.models?.map((entry) => entry.model),
    messages: info.questions === undefined && info.answers === undefined ? undefined : (info.questions ?? 0) + (info.answers ?? 0),
    startedAt: info.startedAt,
    lastUsedAt: info.lastUsedAt,
    context: info.context?.share,
    more,
  };
}

export function usePanelWindow(
  chatsStore: StoreApi<PanelChatsState> | undefined,
  fallback: StoreApi<ConversationState>,
  labels: InfoLabels,
  { onFeedback, retryOnDownvote = false, feedbackReasons, onResponseFeedback, feedbackText }: FeedbackOptions = {},
): PanelWindowParts {
  const chats = chatsStore ?? NO_CHATS;
  const list = useStore(chats, (state) => state.chats);
  const activeId = useStore(chats, (state) => state.activeId);
  const active = useStore(chats, (state) => state.active);
  const busyIds = useStore(chats, (state) => state.busyIds);
  const saving = useStore(chats, (state) => {
    const now = state.saving?.state ?? 'saved';
    return now === 'saved' && state.saving?.previewsLeftOut ? 'no-pictures' : now;
  });
  const store = active ?? fallback;
  const status = useStore(store, (state) => state.status);
  const [info, setInfo] = useState<{ id: string; info: PanelChatInfo } | null>(null);

  const loadInfo = useCallback(
    (id: string): void => {
      const read = chats.getState().info;
      if (!read) return;
      read(id).then(
        (next) => next && setInfo({ id, info: next }),
        () => undefined,
      );
    },
    [chats],
  );
  const head = useMemo(() => list.find((chat) => chat.id === activeId), [list, activeId]);
  useEffect(() => {
    if (activeId !== null && head !== undefined && status === 'idle') loadInfo(activeId);
  }, [activeId, status, head, loadInfo]);

  const shell = useMemo<PanelWindowParts['shell']>(() => {
    const state = chats.getState();
    const undoable = (run: (id: string) => unknown) => (id: string) => {
      run(id);
      return () => chats.getState().undoLast();
    };
    const exportChat = state.exportChat as ((id: string, format: string) => Promise<SavedFile | null>) | undefined;
    return {
      chats: list,
      activeId,
      busyIds,
      info: info && info.id === activeId ? windowInfo(info.info, labels) : null,
      onOpen: (id) => void state.open(id),
      onNew: () => void state.newChat(),
      onRename: (id, name) => state.rename(id, name),
      onPin: (id, on) => state.pin(id, on),
      onDelete: undoable((id) => state.remove(id)),
      onClear: undoable((id) => state.clear(id)),
      onExport: exportChat ? (id, format) => void exportChat(id, format).then(saveFile, () => undefined) : undefined,
      onOpenInfo: loadInfo,
    };
  }, [chats, list, activeId, busyIds, info, labels, loadInfo]);

  const drafts = useMemo<DraftKeeper | undefined>(() => {
    const state = chats.getState();
    if (!state.getDraft || !state.setDraft || activeId === null) return undefined;
    return { key: activeId, get: (key) => state.getDraft?.(key) ?? '', set: (key, text) => state.setDraft?.(key, text) };
  }, [chats, activeId]);

  // Preserve ordering when a vote is quickly changed, removed or followed by a reason.
  const delivery = useRef(Promise.resolve());
  const [feedbackFailedId, setFeedbackFailedId] = useState<string>();
  const actions = useMemo<MessageActions>(
    () => ({
      retryOnDownvote,
      feedbackReasons,
      feedbackFailedId,
      feedbackBusy: retryOnDownvote && (status === 'sending' || status === 'streaming'),
      onFeedback: (id, helpful, note) => {
        const state = store.getState();
        const index = state.messages.findIndex(m => m.id === id && m.role === 'assistant');
        const answer = state.messages[index];
        if (!answer) return;
        const retry = retryOnDownvote && helpful === false && answer.helpful !== false;
        if (retry && state.streaming) return;
        state.rate(id, helpful, note);
        if (retry) void state.send({ retryFeedbackFor: id, text: 'Try again with AI' });
        if (onResponseFeedback) {
          const question = state.messages.slice(0, index).reverse().find(m => m.role === 'user');
          if (question) {
            const proposal = answer.proposal;
            const feedback: ResponseFeedback = {
              messageId: id, helpful,
              request: question.content,
              response: feedbackText?.(answer) || answer.content || proposal?.changes.map(change => change.label).join(', ') || answer.notice?.text || '',
              source: proposal?.understoodWithoutAI ? 'local' : proposal || answer.content ? 'model' : 'unknown',
              ...(helpful === false && note ? { reason: note } : {}),
            };
            delivery.current = delivery.current.then(async () => {
              try {
                await onResponseFeedback(feedback);
                setFeedbackFailedId(current => current === id ? undefined : current);
              } catch {
                setFeedbackFailedId(id);
              }
            });
          }
        }
        if (note === undefined) onFeedback?.(id, helpful);
        else onFeedback?.(id, helpful, note);
      },
      onAnswerAgain: (id) => void store.getState().answerAgain(id),
      onEditQuestion: (id, text) => void store.getState().editQuestion(id, text),
    }),
    [store, onFeedback, retryOnDownvote, feedbackReasons, status, onResponseFeedback, feedbackText, feedbackFailedId],
  );

  const context = info && info.id === activeId ? info.info.context?.share : undefined;
  return { store, shell, drafts, actions, context, saving };
}
