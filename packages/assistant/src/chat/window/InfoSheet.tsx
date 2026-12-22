import { useEffect, useRef, type KeyboardEvent } from 'react';
import { IconButton } from '../../ui/IconButton';
import type { WindowSettings } from './window-settings';

export type WindowInfo = {
  readonly name: string;
  readonly title?: string | null;
  readonly summary?: string | null;
  readonly models?: readonly string[];
  readonly messages?: number;
  readonly startedAt?: number;
  readonly lastUsedAt?: number;
  readonly context?: number;
  readonly more?: readonly { readonly label: string; readonly value: string }[];
};

export type InfoSheetProps = {
  settings: WindowSettings;
  info: WindowInfo;
  onClose: () => void;
  'data-testid': string;
};

function when(at: number | undefined, locale: string | undefined): string | null {
  if (at === undefined) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at));
}

export function InfoSheet({ settings, info, onClose, 'data-testid': testId }: InfoSheetProps) {
  const { labels, locale } = settings;
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sheet.current?.querySelector('button')?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  };
  const rows: readonly (readonly [string, string, string | null | undefined])[] = [
    ['name', labels.infoName, info.name],
    ['title', labels.infoTitle, info.title],
    ['summary', labels.infoSummary, info.summary],
    ['model', labels.infoModel, info.models?.join(', ')],
    ['messages', labels.infoMessages, info.messages === undefined ? null : String(info.messages)],
    ['started', labels.infoStarted, when(info.startedAt, locale)],
    ['changed', labels.infoChanged, when(info.lastUsedAt, locale)],
    ['context', labels.infoContext, info.context === undefined ? null : `${Math.round(info.context * 100)}%`],
    ...(info.more ?? []).map((row, index) => [`more-${index}`, row.label, row.value] as const),
  ];
  const shown = rows.filter((row) => row[2] !== null && row[2] !== undefined && row[2] !== '');
  return (
    <div
      ref={sheet}
      className="assistant-window-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={labels.info}
      data-testid={testId}
      onKeyDown={onKeyDown}
    >
      <div className="assistant-window-list-bar">
        <h2 className="assistant-window-name">{labels.info}</h2>
        <IconButton icon="close" aria-label={labels.closeInfo} data-testid={`${testId}-close`} onPress={onClose} />
      </div>
      <dl className="assistant-window-info">
        {shown.length === 0 ? <p className="assistant-window-list-none">{labels.infoNothing}</p> : null}
        {shown.map(([id, label, value]) => (
          <div key={id} className="assistant-window-info-row" data-testid={`${testId}-${id}`}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
