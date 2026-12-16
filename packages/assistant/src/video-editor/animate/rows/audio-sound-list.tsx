import { type PointerEvent, useRef } from 'react';
import { IconButton } from '../../components/IconButton';
import { timelineSecondsAt } from '../../packages/timeline';
import { useAnimate } from '../animate-store';
import { IconAdd } from '../legacy/cutting-room/host/icons';
import { clockWords } from './audio-field';
import styles from './audio-rows.module.css';

const MS_PER_SECOND = 1000;
const DRAG_START_PX = 8;

export type ListedSound = {
  readonly id: string;
  readonly name: string;
  readonly durationMs: number;
};

type Props = {
  readonly sounds: readonly ListedSound[];
  readonly testId: string;
  readonly busyId?: string | null;
  readonly onPlace: (sound: ListedSound, startMs: number) => void;
};

function SoundItem({
  sound,
  testId,
  busy,
  onPlace,
}: Readonly<{
  sound: ListedSound;
  testId: string;
  busy: boolean;
  onPlace: Props['onPlace'];
}>): JSX.Element {
  const from = useRef<number | null>(null);
  const down = (event: PointerEvent<HTMLDivElement>): void => {
    if ((event.target as HTMLElement).closest('button')) return;
    from.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const up = (event: PointerEvent<HTMLDivElement>): void => {
    const start = from.current;
    from.current = null;
    if (start === null || Math.abs(event.clientX - start) < DRAG_START_PX) return;
    const seconds = timelineSecondsAt(event.clientX);
    if (seconds !== null) onPlace(sound, seconds * MS_PER_SECOND);
  };
  return (
    <div
      className={styles.item}
      data-testid={`${testId}-${sound.id}`}
      title="Drag onto the timeline, or tap + to add at the play line"
      onPointerDown={down}
      onPointerUp={up}
    >
      <span className={styles.itemName}>{sound.name}</span>
      <span className={styles.itemLength}>{clockWords(sound.durationMs)}</span>
      <IconButton
        icon={IconAdd}
        label={`Add "${sound.name}" at the play line`}
        testId={`${testId}-${sound.id}-add`}
        disabled={busy}
        onClick={() => onPlace(sound, useAnimate.getState().playMs)}
      />
    </div>
  );
}

export function SoundList({ sounds, testId, busyId = null, onPlace }: Props): JSX.Element {
  return (
    <div className={styles.list} data-testid={testId}>
      {sounds.map((sound) => (
        <SoundItem key={sound.id} sound={sound} testId={testId} busy={busyId === sound.id} onPlace={onPlace} />
      ))}
    </div>
  );
}
