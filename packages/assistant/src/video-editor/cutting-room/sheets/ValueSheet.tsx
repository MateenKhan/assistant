import type { ReactNode } from 'react';
import { SheetFrame } from './SheetFrame';
import { ValueRowControl } from './ValueRowControl';
import { withNeutralValue, withShownValue, type NumberRecord, type ValueRow } from './value-rows';

export type ValueSheetProps<V> = {
  readonly value: V;
  readonly onChange: (next: V) => void;
  readonly onDone: () => void;
};

type Props<V> = ValueSheetProps<V> & {
  readonly title: string;
  readonly testId: string;
  readonly rows: readonly ValueRow<V>[];
  readonly normalise: (value: V) => V;
  readonly children?: ReactNode;
};

type RowsProps<V> = ValueSheetProps<V> & { readonly rows: readonly ValueRow<V>[]; readonly normalise: (value: V) => V };

export function valueRowControls<V extends NumberRecord<V>>({ rows, value, normalise, onChange, onDone }: Readonly<RowsProps<V>>): JSX.Element[] {
  return rows.map((row) => (
    <ValueRowControl
      key={row.key}
      row={row}
      stored={value[row.key]}
      onShown={(raw) => onChange(normalise(withShownValue(row, value, raw)))}
      onReset={() => {
        onChange(withNeutralValue(row, value));
        onDone();
      }}
      onRelease={onDone}
    />
  ));
}

export function ValueSheet<V extends NumberRecord<V>>({ title, testId, rows, value, normalise, onChange, onDone, children }: Readonly<Props<V>>): JSX.Element {
  return (
    <SheetFrame title={title} testId={testId} onKeep={onDone}>
      {valueRowControls({ rows, value, normalise, onChange, onDone })}
      {children}
    </SheetFrame>
  );
}
