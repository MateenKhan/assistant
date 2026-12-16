import { IconButton } from '../host/button';
import { NumberField, RangeSlider } from '../host/fields';
import { IconResetValue } from './SheetIcons';
import { shownValue, type ValueRow } from './value-rows';
import styles from './sheets-view.module.css';

type RowProps<V> = {
  readonly row: ValueRow<V>;
  readonly stored: number;
  readonly onShown: (raw: number) => void;
  readonly onReset: () => void;
  readonly onRelease: () => void;
};

export function ValueRowControl<V>({ row, stored, onShown, onReset, onRelease }: Readonly<RowProps<V>>): JSX.Element {
  const shown = shownValue(row, stored);
  const { testId, caption } = row;
  return (
    <div className={styles.row} data-testid={`${testId}-row`} onPointerUp={onRelease} onKeyUp={onRelease}>
      <span className={styles.caption} data-testid={`${testId}-caption`} onDoubleClick={onReset}>
        {caption}
      </span>
      <div className={styles.slide}>
        <RangeSlider label={caption} testId={`${testId}-slider`} value={shown} min={row.min} max={row.max} step={row.step} onChange={onShown} />
      </div>
      <NumberField
        field={testId}
        testid={testId}
        label={caption}
        value={shown}
        min={row.min}
        max={row.max}
        maxDecimals={0}
        allowNegative={row.min < 0}
        unitless
        compact
        suffix={row.suffix}
        onCommit={(next) => {
          onShown(next);
          onRelease();
        }}
      />
      <IconButton icon={IconResetValue} label={`Reset ${caption}`} tone="muted" testId={`${testId}-reset`} onClick={onReset} />
    </div>
  );
}
