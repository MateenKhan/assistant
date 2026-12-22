import type { ReactNode } from 'react';
import { IconButton } from '../../ui/IconButton';
import type { ChatEntry } from './chat-entry';
import { MenuButton, type MenuRow } from './WindowMenu';
import { RenameField } from './RenameField';
import type { WindowSettings, WindowWidth } from './window-settings';

export type WindowSize = { readonly wider: boolean; readonly taller: boolean };

export type WindowHeaderProps = {
  settings: WindowSettings;
  width: WindowWidth;
  chat: ChatEntry | null;
  tabs: ReactNode;
  renaming: boolean;
  listOpen?: boolean;
  size: WindowSize;
  menuRows: readonly MenuRow[];
  onRenameDone: (name: string | null) => void;
  onOpenList?: () => void;
  onNew?: () => void;
  onClose?: () => void;
  onSize?: (size: WindowSize) => void;
  onMenu: (id: string) => void;
  'data-testid': string;
};

export function WindowHeader({
  settings,
  width,
  chat,
  tabs,
  renaming,
  listOpen,
  size,
  menuRows,
  onRenameDone,
  onOpenList,
  onNew,
  onClose,
  onSize,
  onMenu,
  'data-testid': testId,
}: WindowHeaderProps) {
  const { labels } = settings;
  const phone = width === 'phone';
  const name = chat?.name || labels.unnamed;
  const showTabs = tabs !== null && !renaming;
  return (
    <header className="assistant-window-header" data-testid={testId} data-tabs={showTabs || undefined}>
      <div className="assistant-window-bar">
        {onOpenList ? (
          <IconButton
            icon={phone ? 'back' : 'chat-list'}
            aria-label={phone ? labels.back : listOpen ? labels.closeList : labels.openList}
            pressed={phone ? undefined : listOpen}
            data-testid={`${testId}-list`}
            onPress={onOpenList}
          />
        ) : null}
        {showTabs ? (
          tabs
        ) : (
          <div className="assistant-window-heading">
            {renaming && chat ? (
              <RenameField name={chat.name} label={labels.renameField} data-testid={`${testId}-rename`} onDone={onRenameDone} />
            ) : (
              <h2 className="assistant-window-name" data-testid={`${testId}-name`}>
                {name}
              </h2>
            )}
            {chat?.title && !renaming ? (
              <p className="assistant-window-title" data-testid={`${testId}-title`}>
                {chat.title}
              </p>
            ) : null}
          </div>
        )}
        <div className="assistant-window-bar-end">
          {settings.newChat && onNew ? (
            <IconButton icon="new-chat" aria-label={labels.newChat} data-testid={`${testId}-new`} onPress={onNew} />
          ) : null}
          {!phone && settings.wider && onSize ? (
            <IconButton
              icon="wider"
              pressed={size.wider}
              aria-label={size.wider ? labels.narrower : labels.wider}
              data-testid={`${testId}-wider`}
              onPress={() => onSize({ ...size, wider: !size.wider })}
            />
          ) : null}
          {!phone && settings.taller && onSize ? (
            <IconButton
              icon="taller"
              pressed={size.taller}
              aria-label={size.taller ? labels.shorter : labels.taller}
              data-testid={`${testId}-taller`}
              onPress={() => onSize({ ...size, taller: !size.taller })}
            />
          ) : null}
          <MenuButton rows={menuRows} label={labels.more} data-testid={`${testId}-more`} onChoose={onMenu} />
          {settings.close && onClose ? (
            <IconButton icon="close" aria-label={labels.close} data-testid={`${testId}-close`} onPress={onClose} />
          ) : null}
        </div>
      </div>
      {showTabs && chat?.title ? (
        <p className="assistant-window-title assistant-window-title-line" data-testid={`${testId}-title`}>
          {chat.title}
        </p>
      ) : null}
    </header>
  );
}
