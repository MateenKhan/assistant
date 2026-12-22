import { useEffect, useRef, type KeyboardEvent, type WheelEvent } from 'react';
import { IconButton } from '../../ui/IconButton';
import type { ChatEntry } from './chat-entry';
import type { WindowSettings } from './window-settings';

export type ChatTabsProps = {
  settings: WindowSettings;
  tabs: readonly ChatEntry[];
  activeId: string | null;
  busyIds?: readonly string[];
  onOpen: (id: string) => void;
  onCloseTab?: (id: string) => void;
  'data-testid': string;
};

export function ChatTabs({ settings, tabs, activeId, busyIds, onOpen, onCloseTab, 'data-testid': testId }: ChatTabsProps) {
  const { labels } = settings;
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    row.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeId, tabs.length]);
  const focusSelected = (): void => {
    requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, at: number): void => {
    if (event.target !== event.currentTarget) return;
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      const next = tabs[(at + step + tabs.length) % tabs.length];
      if (next) onOpen(next.id);
      focusSelected();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(tabs[at]!.id);
    } else if (event.key === 'Delete' && onCloseTab) {
      event.preventDefault();
      onCloseTab(tabs[at]!.id);
      focusSelected();
    }
  };
  const onWheel = (event: WheelEvent<HTMLDivElement>): void => {
    if (event.deltaX === 0 && row.current) row.current.scrollLeft += event.deltaY;
  };
  return (
    <div ref={row} className="assistant-window-tabs" role="tablist" aria-label={labels.tabs} data-testid={testId} onWheel={onWheel}>
      {tabs.map((chat, at) => {
        const name = chat.name || labels.unnamed;
        return (
          <div
            key={chat.id}
            role="tab"
            className="assistant-window-tab"
            aria-selected={chat.id === activeId}
            tabIndex={chat.id === activeId ? 0 : -1}
            data-busy={busyIds?.includes(chat.id) || undefined}
            data-testid={`${testId}-${chat.id}`}
            onClick={() => onOpen(chat.id)}
            onKeyDown={(event) => onKeyDown(event, at)}
          >
            <span className="assistant-window-tab-name">{name}</span>
            {onCloseTab ? (
              <span className="assistant-window-tab-close" onClick={(event) => event.stopPropagation()}>
                <IconButton
                  icon="close"
                  size="small"
                  aria-label={labels.closeTab(name)}
                  data-testid={`${testId}-${chat.id}-close`}
                  onPress={() => onCloseTab(chat.id)}
                />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
