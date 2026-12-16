import { IconButton } from '../host/button';
import { MS_PER_SECOND } from '../model/frames';
import { fadeLimitMs, fittedFadeMs, FULL_VOLUME, SPEEDS, type AudioClip } from '../model/timeline';
import { IconMuted, IconSound } from '../ui/CuttingRoomIcons';
import { SheetFrame } from '../sheets/SheetFrame';
import type { ValueRow } from '../sheets/value-rows';
import { valueRowControls } from '../sheets/ValueSheet';
import styles from '../sheets/sheets-view.module.css';
import { withMusic, withPictureSpeed, withPictureVolume } from './piece-changes';
import { SecondsRow } from './SecondsRow';
import type { Selected } from './selected';
import { applyOnce, type ToolsInput } from './tool-input';

export type SheetProps = { readonly input: ToolsInput; readonly selected: Selected; readonly close: () => void };

type VolumeValue = { readonly percent: number };

const PERCENT = 100;
const NO_VOLUME = 0;
const SLIDER_STEP = 1;
const UNIT_PER_SHOWN = 1;

const VOLUME_ROWS: readonly ValueRow<VolumeValue>[] = [
  { key: 'percent', caption: 'Volume', testId: 'cutting-tools-volume', min: NO_VOLUME, max: PERCENT, step: SLIDER_STEP, neutral: PERCENT, suffix: '%', storedPerShown: UNIT_PER_SHOWN },
];

const HEARD_BEFORE_MUTE = new Map<string, number>();

const sameVolume = (value: VolumeValue) => value;

function volumeOf(selected: Selected): number | null {
  if (selected.kind === 'music') return selected.clip.volume;
  if (selected.kind === 'picture' && selected.clip.kind === 'take') return selected.clip.volume;
  return null;
}

export function VolumeSheet({ input, selected }: Readonly<SheetProps>): JSX.Element | null {
  if (volumeOf(selected) === null) return null;
  return (
    <SheetFrame title="Volume" testId="cutting-tools-volume-sheet" onKeep={input.onDone}>
      {volumeControls(input, selected)}
    </SheetFrame>
  );
}

export function volumeControls(input: ToolsInput, selected: Selected, withMute = true): JSX.Element | null {
  const volume = volumeOf(selected);
  if (volume === null || selected.kind === 'none') return null;
  const mutable = withMute && selected.kind === 'picture';
  const muted = mutable && volume <= NO_VOLUME;
  const heard = HEARD_BEFORE_MUTE.get(selected.itemId);
  const shown = muted && heard !== undefined ? heard : volume;
  const write = (share: number) =>
    selected.kind === 'music' ? withMusic(input.film, selected.itemId, (clip) => ({ ...clip, volume: share })) : withPictureVolume(input.film, selected.itemId, share);
  return (
    <>
      {valueRowControls({ rows: VOLUME_ROWS, value: { percent: Math.round(shown * PERCENT) }, normalise: sameVolume, onChange: (next) => input.onChange(write(next.percent / PERCENT)), onDone: input.onDone })}
      {mutable && (
        <IconButton
          icon={muted ? IconMuted : IconSound}
          label={muted ? 'Turn the clip sound on' : 'Mute the clip sound'}
          testId="cutting-tools-mute"
          pressed={muted}
          onClick={() => {
            if (!muted) HEARD_BEFORE_MUTE.set(selected.itemId, volume);
            applyOnce(input, write(muted ? (heard ?? FULL_VOLUME) : NO_VOLUME));
          }}
        />
      )}
    </>
  );
}

export function SpeedSheet({ input, selected, close }: Readonly<SheetProps>): JSX.Element | null {
  if (selected.kind !== 'picture' || selected.clip.kind !== 'take') return null;
  const current = selected.clip.speed;
  return (
    <SheetFrame title="Speed" testId="cutting-tools-speed-sheet" onKeep={close}>
      <div className={styles.actions} role="group" aria-label="Speed">
        {SPEEDS.map((speed) => (
          <IconButton
            key={speed}
            label={`Play at ${speed} times`}
            caption={`${speed}x`}
            pressed={speed === current}
            testId={`cutting-tools-speed-${speed}`}
            onClick={() => applyOnce(input, withPictureSpeed(input.film, selected.itemId, speed))}
          />
        ))}
      </div>
    </SheetFrame>
  );
}

type FadeKey = 'fadeInMs' | 'fadeOutMs';

const FADE_ROWS: readonly { readonly key: FadeKey; readonly caption: string; readonly testId: string }[] = [
  { key: 'fadeInMs', caption: 'Fade in', testId: 'cutting-tools-fade-in' },
  { key: 'fadeOutMs', caption: 'Fade out', testId: 'cutting-tools-fade-out' },
];

function fadedClip(clip: AudioClip, key: FadeKey, seconds: number): AudioClip {
  return { ...clip, [key]: fittedFadeMs(clip, seconds * MS_PER_SECOND) };
}

export function FadesSheet({ input, selected, close }: Readonly<SheetProps>): JSX.Element | null {
  if (selected.kind !== 'music') return null;
  const { clip, itemId } = selected;
  return (
    <SheetFrame title="Fades" testId="cutting-tools-fades-sheet" onKeep={close}>
      {FADE_ROWS.map(({ key, caption, testId }) => (
        <SecondsRow
          key={key}
          caption={caption}
          testId={testId}
          seconds={clip[key] / MS_PER_SECOND}
          maxSeconds={fadeLimitMs(clip) / MS_PER_SECOND}
          onSeconds={(seconds) => input.onChange(withMusic(input.film, itemId, (each) => fadedClip(each, key, seconds)))}
          onRelease={input.onDone}
        />
      ))}
    </SheetFrame>
  );
}
