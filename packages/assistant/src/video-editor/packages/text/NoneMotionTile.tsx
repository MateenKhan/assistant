import styles from './motion-picker.module.css';

const MARK_BOX = 24;
const MARK_CENTRE = MARK_BOX / 2;
const MARK_RADIUS = 9;
const MARK_SLASH_FROM = 5.6;
const MARK_SLASH_TO = MARK_BOX - MARK_SLASH_FROM;

type Props = {
  readonly name: string;
  readonly testId: string;
  readonly chosen: boolean;
  readonly onChoose: () => void;
};

export function NoneMotionTile({ name, testId, chosen, onChoose }: Readonly<Props>): JSX.Element {
  return (
    <button type="button" className={styles.tile} aria-pressed={chosen} data-testid={testId} onClick={onChoose}>
      <span className={styles.preview}>
        <svg
          className={styles.noneMark}
          viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx={MARK_CENTRE} cy={MARK_CENTRE} r={MARK_RADIUS} />
          <line x1={MARK_SLASH_FROM} y1={MARK_SLASH_TO} x2={MARK_SLASH_TO} y2={MARK_SLASH_FROM} />
        </svg>
      </span>
      <span className={styles.tileName}>{name}</span>
    </button>
  );
}
