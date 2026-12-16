import { IconButton } from '../../components/IconButton';
import { IconKeyframe } from '../../components/panel-icons';
import { seekAnimate } from '../animate-store';
import type { MotionAt } from '../legacy/cutting-room/model/piece-keyframes';
import { NEUTRAL_PLACEMENT, type Placement } from '../legacy/cutting-room/placement/placement';
import type { VideoClip } from '../video-clips';
import { onKeyframe, toggleKeyframe } from './clip-edits';
import { motionOf } from './clip-piece';
import styles from './effect-controls.module.css';
import { useFilmFrameSize } from './film-frame';
import { KeyframeStrip } from './KeyframeStrip';
import { animated, neighbourKey, setAnimating, setClipMotion } from './motion-edits';
import { ScrubNumber } from './ScrubNumber';

/** Premiere's Effect Controls for a clip: Motion (position, scale, rotation) and Opacity, with keyframes. */

const MS_PER_SECOND = 1000;
const PERCENT = 100;

type Row = {
  readonly id: string;
  readonly label: string;
  readonly fields: readonly {
    readonly id: string;
    readonly label: string;
    readonly unit: string;
    readonly digits: number;
    readonly step: number;
    readonly min?: number;
    readonly max?: number;
    readonly get: (motion: MotionAt) => number;
    readonly set: (motion: MotionAt, value: number) => MotionAt;
  }[];
  readonly reset: (motion: MotionAt) => MotionAt;
};

function placed(motion: MotionAt, change: Partial<Placement>): MotionAt {
  return { ...motion, placement: { ...motion.placement, ...change } };
}

function rows(frame: { readonly width: number; readonly height: number }): readonly Row[] {
  const short = Math.min(frame.width, frame.height);
  return [
    {
      id: 'position',
      label: 'Position',
      fields: [
        {
          id: 'x',
          label: 'Position across, pixels from the left',
          unit: '',
          digits: 1,
          step: 1,
          get: (motion) => frame.width / 2 + motion.placement.x * short,
          set: (motion, value) => placed(motion, { x: (value - frame.width / 2) / short }),
        },
        {
          id: 'y',
          label: 'Position down, pixels from the top',
          unit: '',
          digits: 1,
          step: 1,
          get: (motion) => frame.height / 2 + motion.placement.y * short,
          set: (motion, value) => placed(motion, { y: (value - frame.height / 2) / short }),
        },
      ],
      reset: (motion) => placed(motion, { x: 0, y: 0 }),
    },
    {
      id: 'scale',
      label: 'Scale',
      fields: [
        {
          id: 'scale',
          label: 'Scale',
          unit: '',
          digits: 1,
          step: 0.5,
          min: 1,
          max: 1000,
          get: (motion) => motion.placement.scalePercent,
          set: (motion, value) => placed(motion, { scalePercent: value }),
        },
      ],
      reset: (motion) => placed(motion, { scalePercent: NEUTRAL_PLACEMENT.scalePercent }),
    },
    {
      id: 'rotation',
      label: 'Rotation',
      fields: [
        {
          id: 'rotation',
          label: 'Rotation',
          unit: '°',
          digits: 1,
          step: 0.5,
          min: -180,
          max: 180,
          get: (motion) => motion.placement.rotationDegrees,
          set: (motion, value) => placed(motion, { rotationDegrees: value }),
        },
      ],
      reset: (motion) => placed(motion, { rotationDegrees: 0 }),
    },
    {
      id: 'opacity',
      label: 'Opacity',
      fields: [
        {
          id: 'opacity',
          label: 'Opacity',
          unit: '%',
          digits: 1,
          step: 0.5,
          min: 0,
          max: 100,
          get: (motion) => motion.opacity * PERCENT,
          set: (motion, value) => ({ ...motion, opacity: value / PERCENT }),
        },
      ],
      reset: (motion) => ({ ...motion, opacity: 1 }),
    },
  ];
}

export function MotionControls({ clip, localS }: { readonly clip: VideoClip; readonly localS: number }): JSX.Element {
  const frame = useFilmFrameSize();
  const motion = motionOf(clip, localS);
  const on = animated(clip);
  const keyed = onKeyframe(clip, localS);
  const before = neighbourKey(clip, localS, -1);
  const after = neighbourKey(clip, localS, 1);
  const seek = (seconds: number): void => seekAnimate((clip.startS + seconds) * MS_PER_SECOND);
  return (
    <section className={styles.panel} data-testid="animate-fx" data-animated={String(on)}>
      <header className={styles.head}>
        <button
          type="button"
          className={`${styles.stopwatch} ${on ? styles.stopwatchOn : ''}`}
          aria-pressed={on}
          aria-label={on ? 'Stop animating: keep this look and remove every keyframe' : 'Animate: put a first keyframe at the play line'}
          title={on ? 'Stop animating (removes the keyframes)' : 'Animate (Toggle animation)'}
          data-testid="animate-fx-stopwatch"
          onClick={() => setAnimating(clip.id, !on, localS)}
        >
          ⏱
        </button>
        <span className={styles.title}>Motion and opacity</span>
        <span className={styles.keyNav}>
          <button
            type="button"
            className={styles.navButton}
            aria-label="Go to the previous keyframe"
            data-testid="animate-fx-key-before"
            disabled={before === null}
            onClick={() => before !== null && seek(before)}
          >
            ◀
          </button>
          <IconButton
            icon={IconKeyframe}
            label={keyed ? 'Remove the keyframe at the play line' : 'Add a keyframe at the play line'}
            pressed={keyed}
            testId="animate-fx-key"
            onClick={() => toggleKeyframe(clip.id, localS)}
          />
          <button
            type="button"
            className={styles.navButton}
            aria-label="Go to the next keyframe"
            data-testid="animate-fx-key-after"
            disabled={after === null}
            onClick={() => after !== null && seek(after)}
          >
            ▶
          </button>
        </span>
      </header>
      {rows(frame).map((row) => (
        <div key={row.id} className={styles.row} data-testid={`animate-fx-${row.id}`}>
          <span className={styles.label}>{row.label}</span>
          <span className={styles.fields}>
            {row.fields.map((field) => (
              <ScrubNumber
                key={field.id}
                label={field.label}
                testId={`animate-fx-${field.id}`}
                value={field.get(motion)}
                step={field.step}
                digits={field.digits}
                unit={field.unit}
                min={field.min}
                max={field.max}
                onChange={(value) => setClipMotion(clip.id, field.set(motionOf(clip, localS), value), localS)}
              />
            ))}
          </span>
          <button
            type="button"
            className={styles.reset}
            aria-label={`Reset ${row.label.toLowerCase()}`}
            title="Reset"
            data-testid={`animate-fx-${row.id}-reset`}
            onClick={() => setClipMotion(clip.id, row.reset(motionOf(clip, localS)), localS)}
          >
            ↺
          </button>
        </div>
      ))}
      <KeyframeStrip clip={clip} localS={localS} />
      <span className={styles.hint}>
        Position is in pixels of the {frame.width} × {frame.height} frame. With the stopwatch on, every change sets a keyframe at the play
        line.
      </span>
    </section>
  );
}
