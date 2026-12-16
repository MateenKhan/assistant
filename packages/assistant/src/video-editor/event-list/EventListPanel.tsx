import { IconButton } from '../components/IconButton';
import { IconClose } from '../components/EditorIcons';
import { duplicated, NO_REPEAT, nudged, retimedRow, roundedSeconds, snappedToBeat, sortedByTime, withoutRow, withRepeat, withRow, withSettings, type ListedEvent } from './event-list-model';
import type { EventKind, EventListView } from './event-kind';
import { IconSortByTime } from './EventListIcons';
import { EventListRow } from './EventListRow';
import { EventTemplates } from './EventTemplates';
import styles from './event-list.module.css';

export type { EventKind, EventListView, KindSettingsProps } from './event-kind';

type Props = {
  readonly kinds: readonly EventKind[];
  readonly rows: readonly ListedEvent[];
  readonly onRows: (rows: ListedEvent[]) => void;
  readonly view: EventListView;
  readonly templateSpace: string;
  readonly newId: () => string;
  readonly onClose?: () => void;
};

export function EventListPanel({ kinds, rows, onRows, view, templateSpace, newId, onClose }: Readonly<Props>): JSX.Element {
  const kindOf = (id: string): EventKind | undefined => kinds.find((kind) => kind.id === id);
  const add = (kind: EventKind): void => onRows(withRow(rows, { id: newId(), atSeconds: roundedSeconds(view.playSeconds), kindId: kind.id, settings: kind.defaults, repeat: NO_REPEAT }));
  return (
    <section className={styles.panel} data-testid="event-list" data-count={String(rows.length)} data-fps={String(view.fps)} data-beats={String(view.beats.length)} aria-label="Event list">
      <div className={styles.head}>
        <span className={styles.adds} role="group" aria-label="Add an event at the play line">
          {kinds
            .filter((kind) => kind.addable !== false)
            .map((kind) => (
              <IconButton key={kind.id} icon={kind.icon} label={`Add at the play line: ${kind.label}`} testId={`event-list-add-${kind.id}`} side="bottom" hitPad onClick={() => add(kind)} />
            ))}
        </span>
        <span className={styles.headActions}>
          <IconButton icon={IconSortByTime} label="Sort the list by time" testId="event-list-sort" side="bottom" hitPad onClick={() => onRows(sortedByTime(rows))} />
          {onClose && <IconButton icon={IconClose} label="Close the event list" testId="event-list-close" side="bottom" hitPad onClick={onClose} />}
        </span>
      </div>
      <ol className={styles.rows} data-testid="event-list-rows">
        {rows.map((row, index) => (
          <EventListRow
            key={row.id}
            row={row}
            index={index}
            kind={kindOf(row.kindId)}
            view={view}
            actions={{
              onTime: (seconds) => onRows(retimedRow(rows, row.id, seconds)),
              onNudge: (frames) => onRows(nudged(rows, row.id, frames, view.fps)),
              onSnap: () => onRows(snappedToBeat(rows, row.id, view.beats)),
              onRepeat: (repeat) => onRows(withRepeat(rows, row.id, repeat)),
              onSettings: (settings) => onRows(withSettings(rows, row.id, settings)),
              onCopy: () => onRows(duplicated(rows, row.id, newId())),
              onDelete: () => onRows(withoutRow(rows, row.id)),
            }}
          />
        ))}
      </ol>
      <EventTemplates space={templateSpace} rows={rows} playSeconds={view.playSeconds} newId={newId} onAdd={(added) => onRows([...rows, ...added])} />
    </section>
  );
}
