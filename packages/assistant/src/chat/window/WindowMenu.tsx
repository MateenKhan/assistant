import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import type { IconName } from '../../ui/icon-paths';

export type MenuRow = {
  readonly id: string;
  readonly icon: IconName;
  readonly label: string;
  readonly tone?: 'danger';
};

export type WindowMenuProps = {
  rows: readonly MenuRow[];
  label: string;
  onChoose: (id: string) => void;
  onClose: () => void;
  'data-testid': string;
};

const STEP: Readonly<Record<string, (at: number, count: number) => number>> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
};

export function WindowMenu({ rows, label, onChoose, onClose, 'data-testid': testId }: WindowMenuProps) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (event: PointerEvent): void => {
      if (!list.current?.parentElement?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [onClose]);
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>): void => {
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = STEP[event.key];
    if (step) {
      event.preventDefault();
      items[step(Math.max(at, 0), items.length)]?.focus();
      return;
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && rows[at]) {
      event.preventDefault();
      onChoose(rows[at]!.id);
    }
  };
  return (
    <ul ref={list} className="assistant-window-menu" role="menu" aria-label={label} data-testid={testId} onKeyDown={onKeyDown}>
      {rows.map((row) => (
        <li
          key={row.id}
          role="menuitem"
          tabIndex={-1}
          className="assistant-window-menu-row"
          data-tone={row.tone}
          data-testid={`${testId}-${row.id}`}
          onClick={() => onChoose(row.id)}
        >
          <Icon name={row.icon} size={16} />
          <span className="assistant-window-menu-text">{row.label}</span>
        </li>
      ))}
    </ul>
  );
}

export type MenuButtonProps = {
  rows: readonly MenuRow[];
  label: string;
  icon?: IconName;
  size?: 'normal' | 'small';
  onChoose: (id: string) => void;
  'data-testid': string;
};

export function MenuButton({ rows, label, icon = 'more', size = 'normal', onChoose, 'data-testid': testId }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const close = (): void => {
    setOpen(false);
    anchor.current?.querySelector('button')?.focus();
  };
  if (rows.length === 0) return null;
  return (
    <span ref={anchor} className="assistant-window-menu-anchor" data-open={open || undefined}>
      <IconButton icon={icon} size={size} aria-label={label} pressed={open} data-testid={testId} onPress={() => setOpen(!open)} />
      {open ? (
        <WindowMenu
          rows={rows}
          label={label}
          data-testid={`${testId}-menu`}
          onClose={close}
          onChoose={(id) => {
            close();
            onChoose(id);
          }}
        />
      ) : null}
    </span>
  );
}
