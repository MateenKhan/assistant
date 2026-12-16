import { type ComponentType, useState } from 'react';
import { IconButton } from '../host/button';
import type { TextAlignment } from '../text/text-item';
import { FontListRow } from './FontListRow';
import styles from './sheets-view.module.css';
import { ALIGN_OPTIONS, FONT_ROWS, SWATCHES, swatchColour, swatchPaint } from './text-options';

export type ColourPickerPart = ComponentType<{ value: string; onChange: (value: string) => void; onClose?: () => void }>;

type SwatchRowProps = {
  readonly label: string;
  readonly testId: string;
  readonly value: string;
  readonly onPick: (colour: string) => void;
  readonly ColourPicker?: ColourPickerPart;
};

const FREE_COLOUR_PAINT = `conic-gradient(${[...SWATCHES, SWATCHES[0]].map(swatchPaint).join(', ')})`;

function isSwatchColour(value: string): boolean {
  return SWATCHES.some((swatch) => swatchColour(swatch) !== '' && swatchColour(swatch).toLowerCase() === value.toLowerCase());
}

export function SwatchRow({ label, testId, value, onPick, ColourPicker }: Readonly<SwatchRowProps>): JSX.Element {
  const [picking, setPicking] = useState(false);
  const custom = value !== '' && !isSwatchColour(value);
  return (
    <>
      <div className={styles.swatches} role="group" aria-label={label} data-testid={`${testId}s`}>
        {SWATCHES.map((swatch) => (
          <button
            key={swatch.id}
            type="button"
            className={styles.swatch}
            aria-label={swatch.name}
            aria-pressed={swatchColour(swatch) !== '' && swatchColour(swatch) === value}
            data-testid={`${testId}-${swatch.id}`}
            style={{ background: swatchPaint(swatch) }}
            onClick={() => onPick(swatchColour(swatch))}
          />
        ))}
        {ColourPicker && (
          <button
            type="button"
            className={styles.swatch}
            aria-label="Any colour"
            aria-pressed={custom}
            aria-expanded={picking}
            data-testid={`${testId}-free`}
            style={{ background: custom ? value : FREE_COLOUR_PAINT }}
            onClick={() => setPicking(!picking)}
          />
        )}
      </div>
      {ColourPicker && picking && (
        <div data-testid={`${testId}-picker`}>
          <ColourPicker value={value} onChange={onPick} onClose={() => setPicking(false)} />
        </div>
      )}
    </>
  );
}

type AlignRowProps = { readonly testId: string; readonly value: TextAlignment; readonly onPick: (align: TextAlignment) => void };

export function AlignRow({ testId, value, onPick }: Readonly<AlignRowProps>): JSX.Element {
  return (
    <div className={styles.actions} role="group" aria-label="Alignment">
      {ALIGN_OPTIONS.map(({ align, label, icon }) => (
        <IconButton
          key={align}
          icon={icon}
          label={label}
          testId={`${testId}-${align}`}
          pressed={value === align}
          onClick={() => onPick(align)}
        />
      ))}
    </div>
  );
}

type FontListProps = { readonly testId: string; readonly value: string; readonly onPick: (fontId: string) => void };

export function FontList({ testId, value, onPick }: Readonly<FontListProps>): JSX.Element {
  return (
    <div className={styles.fonts} role="listbox" aria-label="Font" data-testid={testId}>
      {FONT_ROWS.map((row) => (
        <FontListRow key={row.id} row={row} chosen={value === row.id} onChoose={() => onPick(row.id)} />
      ))}
    </div>
  );
}
