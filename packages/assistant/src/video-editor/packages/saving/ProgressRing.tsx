import styles from './saving.module.css';

const VIEW_SIZE = 36;
const RING_RADIUS = 15;
const RING_CENTRE = VIEW_SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const WHOLE_PERCENT = 100;

type Props = { readonly percent: number; readonly label: string; readonly testId: string };

export function ProgressRing({ percent, label, testId }: Readonly<Props>): JSX.Element {
  const shown = Math.max(0, Math.min(WHOLE_PERCENT, Math.round(percent)));
  const offset = CIRCUMFERENCE * (1 - shown / WHOLE_PERCENT);
  return (
    <span
      className={styles.ring}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={WHOLE_PERCENT}
      aria-valuenow={shown}
      data-testid={testId}
    >
      <svg viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} className={styles.ringArt} aria-hidden="true">
        <circle className={styles.ringTrack} cx={RING_CENTRE} cy={RING_CENTRE} r={RING_RADIUS} />
        <circle
          className={styles.ringSweep}
          cx={RING_CENTRE}
          cy={RING_CENTRE}
          r={RING_RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${RING_CENTRE} ${RING_CENTRE})`}
        />
      </svg>
      <span className={styles.ringNumber}>{`${shown}%`}</span>
    </span>
  );
}
