import { useCallback, useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import type { ColourRole, ThemeMode } from '../../config/assistant-config';
import { useChatWords } from '../../chat-language/use-chat-words';
import { languageMarks, useLanguages } from '../../language/language-context';
import { applyTheme } from '../../theme/apply-theme';
import '../../theme/theme.css';
import type { ChatEntry } from './chat-entry';
import { ChatList } from './ChatList';
import { ChatTabs } from './ChatTabs';
import { EmptyChat } from './EmptyChat';
import { InfoSheet, type WindowInfo } from './InfoSheet';
import { UndoToast, type UndoNote } from './UndoToast';
import { useBackCloses } from './use-back-closes';
import { useOpenTabs } from './use-open-tabs';
import { useKeyboardSafeHeight, useWindowWidth } from './use-window-width';
import { WindowContext, type WindowContextValue } from './window-context';
import { WindowHeader, type WindowSize } from './WindowHeader';
import type { MenuRow } from './WindowMenu';
import { resolveWindowSettings, type ExportFormat, type WindowLabels, type WindowMenuItem, type WindowSettingsInput } from './window-settings';
import './window-tokens.css';
import { ChatResizeHandle, type ChatResizeOptions } from './ChatResizeHandle';
import './window.css';

export type UndoAction = (() => void) | void;

export type WindowDropZone = Pick<HTMLAttributes<HTMLDivElement>, 'onDragOver' | 'onDragLeave' | 'onDrop'> & { 'data-dragging'?: boolean };

export type ChatWindowProps = {
  dropZone?: WindowDropZone;
  chats: readonly ChatEntry[];
  activeId: string | null;
  children: ReactNode;
  composer: ReactNode;
  banner?: ReactNode;
  notice?: ReactNode;
  overlay?: ReactNode;
  empty?: boolean;
  info?: WindowInfo | null;
  busyIds?: readonly string[];
  settings?: WindowSettingsInput;
  mode?: ThemeMode;
  colours?: Partial<Record<ColourRole, string>>;
  className?: string;
  onOpen?: (id: string) => void;
  onNew?: () => void;
  onRename?: (id: string, name: string) => void;
  onPin?: (id: string, on: boolean) => void;
  onDelete?: (id: string) => UndoAction;
  onClear?: (id: string) => UndoAction;
  onExport?: (id: string, format: string) => void;
  onOpenSettings?: () => void;
  onOpenInfo?: (id: string) => void;
  onClose?: () => void;
  onSize?: (size: WindowSize) => void;
  resize?: ChatResizeOptions;
  onAsk?: (question: string) => void;
  'data-testid'?: string;
};

const EXPORT_PREFIX = 'export:';

const MENU_ICONS: Readonly<Record<Exclude<WindowMenuItem, 'export'>, MenuRow['icon']>> = {
  rename: 'edit',
  info: 'info',
  clear: 'erase',
  delete: 'trash',
  settings: 'settings',
};

type MenuCan = Readonly<Record<WindowMenuItem, boolean>>;

function menuRows(items: readonly WindowMenuItem[], formats: readonly ExportFormat[], labels: WindowLabels, can: MenuCan): MenuRow[] {
  const rows: MenuRow[] = [];
  for (const item of items) {
    if (!can[item]) continue;
    if (item === 'export') {
      for (const format of formats) rows.push({ id: `${EXPORT_PREFIX}${format.id}`, icon: 'download', label: labels.exportAs(format.label) });
    } else {
      rows.push({ id: item, icon: MENU_ICONS[item], label: labels[item], ...(item === 'delete' ? { tone: 'danger' as const } : {}) });
    }
  }
  return rows;
}

export function ChatWindow({
  dropZone,
  chats,
  activeId,
  children,
  composer,
  banner,
  notice,
  overlay,
  empty = false,
  info,
  busyIds,
  settings: settingsInput,
  mode = 'auto',
  colours,
  className,
  onOpen,
  onNew,
  onRename,
  onPin,
  onDelete,
  onClear,
  onExport,
  onOpenSettings,
  onOpenInfo,
  onClose,
  onSize,
  resize: sizing,
  onAsk,
  'data-testid': testId = 'chat-window',
}: ChatWindowProps) {
  const words = useChatWords();
  const languages = useLanguages();
  const settings = useMemo(() => resolveWindowSettings(settingsInput, words, languages[0]?.language), [settingsInput, words, languages]);
  const { labels } = settings;
  const { root, width, fullScreen, beside } = useWindowWidth(settings);
  const [listOpen, setListOpen] = useState(settings.listStartsOpen);
  const [infoOpen, setInfoOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [size, setSize] = useState<WindowSize>({ wider: false, taller: false });
  const [note, setNote] = useState<UndoNote | null>(null);
  const noteKey = useRef(0);
  const active = useMemo(() => chats.find((chat) => chat.id === activeId) ?? null, [chats, activeId]);
  const openTabs = useOpenTabs(chats, activeId, settings.tabsAtStart);

  useEffect(() => {
    if (!root.current) return undefined;
    return applyTheme(root.current, { mode, colours });
  }, [root, mode, colours]);
  useKeyboardSafeHeight(root, fullScreen);
  useBackCloses(fullScreen && settings.backClosesOnPhone, onClose);
  useEffect(() => setRenaming(false), [activeId]);

  const openInfo = useCallback((): void => {
    if (activeId !== null) onOpenInfo?.(activeId);
    setInfoOpen(true);
  }, [activeId, onOpenInfo]);
  const context = useMemo<WindowContextValue>(() => ({ settings, width, openInfo }), [settings, width, openInfo]);
  const focusComposer = (): void => {
    if (width === 'phone') return;
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.assistant-composer-input')?.focus());
  };

  const withUndo = (text: string, undo: UndoAction): void => {
    if (typeof undo !== 'function') return;
    noteKey.current += 1;
    setNote({ key: noteKey.current, text, undo });
  };
  const removeChat = (id: string): void => {
    const chat = chats.find((entry) => entry.id === id);
    withUndo(labels.deleted(chat?.name || labels.unnamed), onDelete?.(id));
  };
  const menuActions: Readonly<Record<string, () => void>> = {
    rename: () => setRenaming(true),
    info: openInfo,
    clear: () => active && withUndo(labels.cleared(active.name || labels.unnamed), onClear?.(active.id)),
    delete: () => active && removeChat(active.id),
    settings: () => onOpenSettings?.(),
  };
  const onMenu = (id: string): void => {
    if (id.startsWith(EXPORT_PREFIX)) {
      if (active) onExport?.(active.id, id.slice(EXPORT_PREFIX.length));
      return;
    }
    menuActions[id]?.();
  };
  const rows = menuRows(settings.menu, settings.exportFormats, labels, {
    rename: !!onRename && !!active,
    info: !!active,
    export: !!onExport && !!active && !empty,
    clear: !!onClear && !!active && !empty,
    delete: !!onDelete && !!active,
    settings: !!onOpenSettings,
  });
  const resize = (next: WindowSize): void => {
    setSize(next);
    onSize?.(next);
  };
  const openChat = (id: string): void => {
    if (!beside) setListOpen(false);
    onOpen?.(id);
    focusComposer();
  };
  const newChat = onNew
    ? (): void => {
        if (!beside) setListOpen(false);
        onNew();
        focusComposer();
      }
    : undefined;
  const closeTab = (id: string): void => {
    const next = openTabs.closeTab(id);
    if (id !== activeId) return;
    if (next !== null) onOpen?.(next);
    else newChat?.();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!settings.shortcuts || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      if (infoOpen) setInfoOpen(false);
      else if (listOpen && !beside) setListOpen(false);
      else if (onClose) onClose();
      else return;
      event.stopPropagation();
    } else if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'o' && newChat) {
      event.preventDefault();
      newChat();
    }
  };
  const showList = settings.list && !!onOpen;
  const showEmpty = empty && settings.emptyChat;
  const tabs =
    settings.tabs && width === 'wide' && onOpen && openTabs.tabs.length > 1 ? (
      <ChatTabs
        settings={settings}
        tabs={openTabs.tabs}
        activeId={activeId}
        busyIds={busyIds}
        data-testid={`${testId}-tabs`}
        onOpen={openChat}
        onCloseTab={closeTab}
      />
    ) : null;
  const classes = ['assistant-root', 'assistant-window', className].filter(Boolean).join(' ');
  const list =
    listOpen && showList ? (
      <ChatList
        settings={settings}
        chats={chats}
        activeId={activeId}
        busyIds={busyIds}
        beside={beside}
        data-testid={`${testId}-list`}
        onOpen={openChat}
        onNew={settings.newChat ? newChat : undefined}
        onRename={onRename}
        onPin={onPin}
        onDelete={onDelete ? removeChat : undefined}
        onClose={() => setListOpen(false)}
      />
    ) : null;

  return (
    <WindowContext.Provider value={context}>
      <div
        ref={root}
        className={classes}
        role="region"
        {...languageMarks(languages)}
        aria-label={labels.window}
        data-testid={testId}
        data-width={width}
        data-full-screen={fullScreen || undefined}
        data-empty-middle={(showEmpty && settings.emptyChatInMiddle) || undefined}
        data-wider={size.wider || undefined}
        data-taller={size.taller || undefined}
        {...dropZone}
        onKeyDown={onKeyDown}
      >
        {sizing && width !== 'phone' && !fullScreen ? (
          <ChatResizeHandle {...sizing} expanded={size.wider} data-testid={testId + '-resize'}
            onRestore={() => { if (size.wider) resize({ ...size, wider: false }); }} />
        ) : null}
        {beside ? list : null}
        <div className="assistant-window-main">
          {settings.header ? (
            <WindowHeader
              settings={settings}
              width={width}
              chat={active}
              tabs={tabs}
              renaming={renaming}
              size={size}
              menuRows={rows}
              listOpen={listOpen && beside}
              data-testid={`${testId}-header`}
              onRenameDone={(name) => {
                setRenaming(false);
                if (name !== null && active) onRename?.(active.id, name);
              }}
              onOpenList={showList ? () => setListOpen(beside ? !listOpen : true) : undefined}
              onNew={newChat}
              onClose={onClose}
              onSize={resize}
              onMenu={onMenu}
            />
          ) : null}
          {banner ? <div className="assistant-window-banner">{banner}</div> : null}
          <div className="assistant-window-body" data-testid={`${testId}-body`}>
            {showEmpty ? <EmptyChat settings={settings} onAsk={onAsk} data-testid={`${testId}-empty`} /> : children}
            {note ? (
              <UndoToast
                note={note}
                undoLabel={labels.undo}
                dismissLabel={labels.dismiss}
                hideAfterMs={settings.undoMs}
                data-testid={`${testId}-undo`}
                onGone={() => setNote(null)}
              />
            ) : null}
          </div>
          {notice ? <div className="assistant-window-notice">{notice}</div> : null}
          <div className="assistant-window-foot" data-testid={`${testId}-foot`}>
            {composer}
          </div>
          {infoOpen ? (
            <InfoSheet
              settings={settings}
              info={info ?? { name: active?.name || labels.unnamed, title: active?.title, lastUsedAt: active?.lastUsedAt }}
              data-testid={`${testId}-info`}
              onClose={() => setInfoOpen(false)}
            />
          ) : null}
        </div>
        {beside ? null : list}
        {overlay}
      </div>
    </WindowContext.Provider>
  );
}
