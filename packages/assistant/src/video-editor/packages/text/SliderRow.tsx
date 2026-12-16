import { NumberField } from '../../components/NumberField';
import { RangeSlider } from '../../components/RangeSlider';
import styles from './motion-picker.module.css';

export type SliderUnit = {
  readonly storedPerShown: number;
  readonly step: number;
  readonly decimals: number;
  readonly suffix: string;
};

export const SECONDS_FROM_MS: SliderUnit = { storedPerShown: 1000, step: 0.1, decimals: 1, suffix: ' s' };
export const PERCENT: SliderUnit = { storedPerShown: 1, step: 1, decimals: 0, suffix: ' %' };

type Props = {
  readonly caption: string;
  readonly testId: string;
  readonly unit: SliderUnit;
  readonly stored: number;
  readonly min: number;
  readonly max: number;
  readonly neutral: number;
  readonly onChange: (stored: number) => void;
};

export function SliderRow({ caption, testId, unit, stored, min, max, neutral, onChange }: Readonly<Props>): JSX.Element {
  const shown = (value: number): number => value / unit.storedPerShown;
  const commit = (next: number): void => onChange(Math.min(max, Math.max(min, Math.round(next * unit.storedPerShown))));
  return (
    <div className={styles.sliderRow} data-testid={`${testId}-row`}>
      <span className={styles.sliderCaption} data-testid={`${testId}-caption`} onDoubleClick={() => onChange(neutral)}>
        {caption}
      </span>
      <div className={styles.slide}>
        <RangeSlider
          label={caption}
          testId={`${testId}-slider`}
          value={shown(stored)}
          min={shown(min)}
          max={shown(max)}
          step={unit.step}
          onChange={commit}
        />
      </div>
      <NumberField
        field={testId}
        testid={testId}
        label={caption}
        value={shown(stored)}
        min={shown(min)}
        max={shown(max)}
        maxDecimals={unit.decimals}
        allowNegative={false}
        unitless
        compact
        suffix={unit.suffix}
        onCommit={commit}
      />
    </div>
  );
}
