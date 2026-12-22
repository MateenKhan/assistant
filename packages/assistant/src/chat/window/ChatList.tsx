import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { groupChats, type ChatEntry, type ChatGroupName } from './chat-entry';
import { MenuButton, type MenuRow } from './WindowMenu';
import { RenameField } from './RenameField';
import type { WindowLabels, WindowSettings } from './window-settings';

export type ChatListProps = {
  settings: WindowSettings;
  chats: readonly ChatEntry[];
  activeId: string | null;
  busyIds?: readonly string[];
  now?: number;
  beside?: boolean;
  onOpen: (id: string) => void;
  onNew?: () => void;
  onRename?: (id: string, name: string) => void;
  onPin?: (id: string, on: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
  'data-testid': string;
};

const GROUP_LABEL: Readonly<Record<ChatGroupName, keyof WindowLabels>> = {
  pinned: 'pinned',
  today: 'today',
  yesterday: 'yesterday',
  earlier: 'earlier',
};

function rowMenu(chat: ChatEntry, labels: WindowLabels, can: { rename: boolean; pin: boolean; remove: boolean }): MenuRow[] {
  const rows: MenuRow[] = [];
  if (can.pin) rows.push({ id: 'pin', icon: 'pin', label: chat.pinned ? labels.unpin : labels.pin });
  if (can.rename) rows.push({ id: 'rename', icon: 'edit', label: labels.rename });
  if (can.remove) rows.push({ id: 'delete', icon: 'trash', label: labels.delete, tone: 'danger' });
  return rows;
}

export function ChatList({
  settings,
  chats,
  activeId,
  busyIds,
  now,
  beside = false,
  onOpen,
  onNew,
  onRename,
  onPin,
  onDelete,
  onClose,
  'data-testid': testId,
}: ChatListProps) {
  const { labels } = settings;
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => groupChats(chats, now ?? Date.now(), query), [chats, now, query]);
  useEffect(() => {
    if (!beside && window.matchMedia?.('(pointer: fine)').matches) search.current?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  };
  const act: Readonly<Record<string, (chat: ChatEntry) => void>> = {
    pin: (chat) => onPin?.(chat.id, !chat.pinned),
    rename: (chat) => setRenamingId(chat.id),
    delete: (chat) => onDelete?.(chat.id),
  };
  const list = (
      <nav className="assistant-window-list" aria-label={labels.chatList} data-beside={beside || undefined} data-testid={testId} onKeyDown={onKeyDown}>
        <div className="assistant-window-list-bar">
          <h2 className="assistant-window-name">{labels.chatList}</h2>
          <div className="assistant-window-bar-end">
            {onNew ? <IconButton icon="new-chat" aria-label={labels.newChat} data-testid={`${testId}-new`} onPress={onNew} /> : null}
            <IconButton icon="close" aria-label={labels.closeList} data-testid={`${testId}-close`} onPress={onClose} />
          </div>
        </div>
        <label className="assistant-window-search">
          <Icon name="search" size={16} />
          <input
            ref={search}
            type="search"
            className="assistant-window-search-input"
            aria-label={labels.searchChats}
            placeholder={labels.searchChats}
            data-testid={`${testId}-search`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="assistant-window-list-scroll" data-testid={`${testId}-scroll`}>
          {groups.length === 0 ? (
            <p className="assistant-window-list-none" data-testid={`${testId}-none`}>
              {chats.length === 0 ? labels.noChats : labels.noMatches}
            </p>
          ) : null}
          {groups.map((group) => (
            <section key={group.name} className="assistant-window-group" data-testid={`${testId}-group-${group.name}`}>
              <h3 className="assistant-window-group-name">{labels[GROUP_LABEL[group.name]] as string}</h3>
              <ul className="assistant-window-rows">
                {group.chats.map((chat) => (
                  <li
                    key={chat.id}
                    className="assistant-window-row"
                    data-active={chat.id === activeId || undefined}
                    data-busy={busyIds?.includes(chat.id) || undefined}
                    data-testid={`${testId}-row-${chat.id}`}
                  >
                    {renamingId === chat.id ? (
                      <RenameField
                        name={chat.name}
                        label={labels.renameField}
                        data-testid={`${testId}-rename-${chat.id}`}
                        onDone={(name) => {
                          setRenamingId(null);
                          if (name !== null) onRename?.(chat.id, name);
                        }}
                      />
                    ) : (
                      <div
                        role="link"
                        tabIndex={0}
                        className="assistant-window-row-main"
                        aria-current={chat.id === activeId ? 'page' : undefined}
                        data-testid={`${testId}-open-${chat.id}`}
                        onClick={() => onOpen(chat.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') onOpen(chat.id);
                        }}
                      >
                        <span className="assistant-window-row-name">
                          {chat.pinned ? <Icon name="pin" size={16} /> : null}
                          <span className="assistant-window-row-name-text">{chat.name || labels.unnamed}</span>
                        </span>
                        {chat.title ? <span className="assistant-window-row-title">{chat.title}</span> : null}
                      </div>
                    )}
                    <MenuButton
                      rows={rowMenu(chat, labels, { rename: !!onRename, pin: !!onPin, remove: !!onDelete })}
                      label={labels.chatMore(chat.name || labels.unnamed)}
                      size="small"
                      data-testid={`${testId}-more-${chat.id}`}
                      onChoose={(id) => act[id]?.(chat)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </nav>
  );
  if (beside) return list;
  return (
    <div className="assistant-window-list-layer" data-testid={`${testId}-layer`}>
      <div className="assistant-window-scrim" data-testid={`${testId}-scrim`} onClick={onClose} />
      {list}
    </div>
  );
}
