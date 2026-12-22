import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DraftKeeper } from '../composer/composer-settings';
import type { MessageActions } from '../messages/message-actions';
import type { ChatWindowProps } from '../window/ChatWindow';
import type { WindowInfo } from '../window/InfoSheet';
import { saveFile, type SavedFile } from '../window/save-file';
import type { WindowLabels } from '../window/window-settings';
import type { ConversationState } from './conversation-store';
import type { ConversationExtras, PanelChatInfo, PanelChatsState } from './panel-chats';

export type PanelWindowParts = {
  readonly store: StoreApi<ConversationState>;
  readonly shell: Pick<
    ChatWindowProps,
    'chats' | 'activeId' | 'busyIds' | 'info' | 'onOpen' | 'onNew' | 'onRename' | 'onPin' | 'onDelete' | 'onClear' | 'onExport' | 'onOpenInfo'
  >;
  readonly drafts: DraftKeeper | undefined;
  readonly actions: MessageActions;
  readonly context: number | undefined;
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
  onFeedback: ((messageId: string, helpful: boolean | null) => void) | undefined,
): PanelWindowParts {
  const chats = chatsStore ?? NO_CHATS;
  const list = useStore(chats, (state) => state.chats);
  const activeId = useStore(chats, (state) => state.activeId);
  const active = useStore(chats, (state) => state.active);
  const busyIds = useStore(chats, (state) => state.busyIds);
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
  useEffect(() => {
    if (activeId !== null && status === 'idle') loadInfo(activeId);
  }, [activeId, status, loadInfo]);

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

  const actions = useMemo<MessageActions>(() => {
    const extras = (): Partial<ConversationExtras> => store.getState() as ConversationState & Partial<ConversationExtras>;
    const has = extras();
    const rated = has.rate !== undefined || onFeedback !== undefined;
    return {
      ...(rated
        ? {
            onFeedback: (id: string, helpful: boolean | null) => {
              extras().rate?.(id, helpful);
              onFeedback?.(id, helpful);
            },
          }
        : {}),
      onAnswerAgain: (id: string) => {
        const again = extras().answerAgain;
        if (again) void again(id);
        else void store.getState().retryLast();
      },
      ...(has.editQuestion ? { onEditQuestion: (id: string, text: string) => void extras().editQuestion?.(id, text) } : {}),
    };
  }, [store, onFeedback]);

  const context = info && info.id === activeId ? info.info.context?.share : undefined;
  return { store, shell, drafts, actions, context };
}
