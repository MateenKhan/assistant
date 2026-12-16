import { IconButton } from '../components/IconButton';
import { IconDelete, IconDuplicate } from '../components/panel-icons';
import { NumberField } from '../components/NumberField';
import { frameAt, nextRepeat, repeatCountOf, withCount, withEverySeconds, type EventRepeat, type EventSettings, type ListedEvent, type RepeatKind } from './event-list-model';
import { rowTimes } from './event-repeats';
import type { EventKind, EventListView } from './event-kind';
import { IconFrameBack, IconFrameForward, IconRepeatBeat, IconRepeatEvery, IconRepeatNone, IconSnapBeat } from './event-list-icons';
import styles from './EventList.module.css';

export const MAX_EVENT_SECONDS = 3600;
const TIME_DECIMALS_SHOWN = 3;
const COUNT_MAX = 2000;
const UNTIL_END_SHOWN = 0;
const NO_SECONDS = 0;

type RepeatLook = { readonly icon: typeof IconRepeatNone; readonly words: string };

const REPEAT_LOOKS: Readonly<Record<RepeatKind, RepeatLook>> = {
  none: { icon: IconRepeatNone, words: 'Happens once: press to repeat it every few seconds' },
  every: { icon: IconRepeatEvery, words: 'Repeats every few seconds: press to repeat it on every beat instead, or once' },
  beat: { icon: IconRepeatBeat, words: 'Repeats on every beat: press to make it happen once' },
};

export type RowActions = {
  readonly onTime: (seconds: number) => void;
  readonly onNudge: (frames: number) => void;
  readonly onSnap: () => void;
  readonly onRepeat: (repeat: EventRepeat) => void;
  readonly onSettings: (settings: EventSettings) => void;
  readonly onCopy: () => void;
  readonly onDelete: () => void;
};

type Props = { readonly row: ListedEvent; readonly index: number; readonly kind: EventKind | undefined; readonly view: EventListView; readonly actions: RowActions };

function repeatWords(repeat: EventRepeat, times: number): string {
  if (repeat.kind === 'none') return 'once';
  const how = repeat.kind === 'every' ? `every ${repeat.everySeconds} s` : 'on every beat';
  return `${how}, ${times} times${repeat.count === null ? ' until the end' : ''}`;
}

export function EventListRow({ row, index, kind, view, actions }: Readonly<Props>): JSX.Element {
  const id = `event-list-${index}`;
  const frame = frameAt(row.atSeconds, view.fps);
  const times = rowTimes(row, view).length;
  const { repeat } = row;
  const look = REPEAT_LOOKS[repeat.kind];
  const Settings = kind?.Settings;
  const Glyph = kind?.icon;
  return (
    <li
      className={styles.row}
      data-testid={`${id}-row`}
      data-kind={row.kindId}
      data-at={row.atSeconds.toFixed(TIME_DECIMALS_SHOWN)}
      data-frame={String(frame)}
      data-repeat={repeat.kind}
      data-occurrences={String(times)}
    >
      <span className={styles.kind} role="img" aria-label={kind?.label ?? row.kindId} data-testid={`${id}-kind`}>
        {Glyph && <Glyph />}
      </span>
      <span className={styles.time}>
        <NumberField field={`${id}-time`} testid={`${id}-time`} label="Time in seconds" value={row.atSeconds} min={NO_SECONDS} max={MAX_EVENT_SECONDS} maxDecimals={TIME_DECIMALS_SHOWN} unitless compact suffix="s" onCommit={actions.onTime} />
      </span>
      <span className={styles.frame} data-testid={`${id}-frame`}>{`frame ${frame} at ${view.fps} fps`}</span>
      <span className={styles.actions}>
        <IconButton icon={IconFrameBack} label="One frame earlier" testId={`${id}-back`} side="top" hitPad onClick={() => actions.onNudge(-1)} />
        <IconButton icon={IconFrameForward} label="One frame later" testId={`${id}-forward`} side="top" hitPad onClick={() => actions.onNudge(1)} />
        {view.beats.length > 0 && <IconButton icon={IconSnapBeat} label="Move to the nearest beat" testId={`${id}-snap`} side="top" hitPad onClick={actions.onSnap} />}
        <IconButton icon={look.icon} label={look.words} testId={`${id}-repeat`} side="top" hitPad data={{ 'data-repeat': repeat.kind }} onClick={() => actions.onRepeat(nextRepeat(repeat, view.beats.length > 0))} />
      </span>
      {repeat.kind !== 'none' && (
        <span className={styles.repeat} data-testid={`${id}-repeat-words`}>
          {repeat.kind === 'every' && (
            <NumberField field={`${id}-every`} testid={`${id}-every`} label="Repeat every, seconds" value={repeat.everySeconds} min={NO_SECONDS} max={MAX_EVENT_SECONDS} maxDecimals={TIME_DECIMALS_SHOWN} unitless compact suffix="s" onCommit={(seconds) => actions.onRepeat(withEverySeconds(repeat, seconds))} />
          )}
          <NumberField field={`${id}-count`} testid={`${id}-count`} label="How many times; 0 repeats until the end" value={repeatCountOf(repeat) ?? UNTIL_END_SHOWN} min={UNTIL_END_SHOWN} max={COUNT_MAX} maxDecimals={0} unitless compact suffix="×" onCommit={(count) => actions.onRepeat(withCount(repeat, count))} />
          <span className={styles.words}>{repeatWords(repeat, times)}</span>
        </span>
      )}
      {Settings && (
        <span className={styles.settings}>
          <Settings settings={row.settings} onSettings={actions.onSettings} testId={`${id}-setting`} />
        </span>
      )}
      <span className={styles.actions}>
        <IconButton icon={IconDuplicate} label="Duplicate this event" testId={`${id}-copy`} side="top" hitPad onClick={actions.onCopy} />
        <IconButton icon={IconDelete} label="Delete this event" tone="danger" testId={`${id}-delete`} side="top" hitPad onClick={actions.onDelete} />
      </span>
    </li>
  );
}
