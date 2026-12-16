import { beginPreview, endPreview, updatePreview } from '../viewer/preview-session';
import styles from './range-slider.module.css';

type Props = {
  readonly label: string;
  readonly testId: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly onChange: (value: number) => void;
};

export function RangeSlider({ label, testId, value, min, max, step, onChange }: Props): JSX.Element {
  const end = () => endPreview();
  return (
    <input
      className={styles.slider}
      type="range"
      aria-label={label}
      data-testid={testId}
      min={min}
      max={max}
      step={step}
      value={Math.min(Math.max(value, min), max)}
      onPointerDown={() => beginPreview(testId)}
      onPointerUp={end}
      onPointerCancel={end}
      onChange={(event) => {
        const next = Number(event.target.value);
        if (Number.isFinite(next)) updatePreview(() => onChange(next));
      }}
    />
  );
}
