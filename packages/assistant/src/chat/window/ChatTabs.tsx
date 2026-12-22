import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { tabsThatFit, type ChatEntry } from './chat-entry';
import type { WindowSettings } from './window-settings';

export type ChatTabsProps = {
  settings: WindowSettings;
  chats: readonly ChatEntry[];
  activeId: string | null;
  busyIds?: readonly string[];
  onOpen: (id: string) => void;
  'data-testid': string;
};

const MORE_MARK_PX = 48;

export function ChatTabs({ settings, chats, activeId, busyIds, onOpen, 'data-testid': testId }: ChatTabsProps) {
  const row = useRef<HTMLDivElement>(null);
  const [widthPx, setWidthPx] = useState(0);
  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return undefined;
    setWidthPx(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setWidthPx(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const shown = widthPx > 0 ? tabsThatFit(chats, activeId, widthPx - MORE_MARK_PX, settings.tabMinPx) : [];
  const hidden = chats.length - shown.length;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, at: number): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      const next = shown[(at + step + shown.length) % shown.length];
      if (next) onOpen(next.id);
      requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(shown[at]!.id);
    }
  };
  return (
    <div ref={row} className="assistant-window-tabs" role="tablist" aria-label={settings.labels.tabs} data-testid={testId}>
      {shown.map((chat, at) => (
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
          <span className="assistant-window-tab-name">{chat.name || settings.labels.unnamed}</span>
        </div>
      ))}
      {hidden > 0 ? (
        <span className="assistant-window-tabs-more" data-testid={`${testId}-hidden`} aria-hidden="true">
          +{hidden}
        </span>
      ) : null}
    </div>
  );
}
