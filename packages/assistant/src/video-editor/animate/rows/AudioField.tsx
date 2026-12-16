import { RangeSlider } from '../../components/RangeSlider';
import styles from './audio-rows.module.css';

type Props = {
  readonly label: string;
  readonly shown: string;
  readonly testId: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly onChange: (value: number) => void;
};

export function SliderField({ label, shown, testId, value, min, max, step, onChange }: Props): JSX.Element {
  return (
    <label className={styles.field}>
      <span className={styles.fieldHead}>
        <span>{label}</span>
        <span data-testid={`${testId}-value`}>{shown}</span>
      </span>
      <RangeSlider label={label} testId={testId} value={value} min={min} max={max} step={step} onChange={onChange} />
    </label>
  );
}

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

export function clockWords(ms: number): string {
  const whole = Math.round(ms / MS_PER_SECOND);
  const minutes = Math.floor(whole / SECONDS_PER_MINUTE);
  const seconds = whole % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
