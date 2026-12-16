import { NumberField, RangeSlider } from '../host/fields';
import styles from '../sheets/sheets-view.module.css';

const STEP_SECONDS = 0.1;
const TENTHS_PER_SECOND = 10;
const SECONDS_DECIMALS = 1;
const NO_SECONDS = 0;

type Props = {
  readonly caption: string;
  readonly testId: string;
  readonly seconds: number;
  readonly maxSeconds: number;
  readonly onSeconds: (seconds: number) => void;
  readonly onRelease: () => void;
};

export function tenthsFloor(seconds: number): number {
  return Math.floor(seconds * TENTHS_PER_SECOND + Number.EPSILON) / TENTHS_PER_SECOND;
}

function tenthsRound(seconds: number): number {
  return Math.round(seconds * TENTHS_PER_SECOND) / TENTHS_PER_SECOND;
}

export function SecondsRow({ caption, testId, seconds, maxSeconds, onSeconds, onRelease }: Readonly<Props>): JSX.Element {
  const max = Math.max(NO_SECONDS, tenthsFloor(maxSeconds));
  const shown = tenthsRound(Math.min(seconds, max));
  const set = (next: number) => onSeconds(Math.min(max, Math.max(NO_SECONDS, Number.isFinite(next) ? next : NO_SECONDS)));
  return (
    <div className={styles.row} data-testid={`${testId}-row`} onPointerUp={onRelease} onKeyUp={onRelease}>
      <span className={styles.caption}>{caption}</span>
      <div className={styles.slide}>
        <RangeSlider label={caption} testId={`${testId}-slider`} value={shown} min={NO_SECONDS} max={max} step={STEP_SECONDS} onChange={set} />
      </div>
      <NumberField
        field={testId}
        testid={testId}
        label={caption}
        value={shown}
        min={NO_SECONDS}
        max={max}
        maxDecimals={SECONDS_DECIMALS}
        unitless
        compact
        suffix="s"
        onCommit={(next) => {
          set(next);
          onRelease();
        }}
      />
    </div>
  );
}
