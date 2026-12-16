import { useRef, type ReactNode } from 'react';
import { useUnitAfterNumber } from './use-unit-after-number';
import styles from '../../styles/kit.module.css';

export function FieldUnitFrame({
  unit,
  unitTag,
  appPalette = true,
  children,
}: Readonly<{ unit: string; unitTag?: string; appPalette?: boolean; children: ReactNode }>): JSX.Element {
  const row = useRef<HTMLSpanElement>(null);
  useUnitAfterNumber(row);
  return (
    <span className={appPalette ? styles.inputWrap : styles.unitFrame}>
      <span ref={row} className={styles.inputRow}>
        {children}
        {unit !== '' && (
          <span className={styles.suffix} data-field-unit="" data-units={unitTag}>
            {unit}
          </span>
        )}
      </span>
    </span>
  );
}
