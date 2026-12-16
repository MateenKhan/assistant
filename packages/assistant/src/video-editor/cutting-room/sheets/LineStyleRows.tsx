import { useState } from 'react';
import { splitLines } from '../text/layout';
import {
  LINE_SIZE_MAX_PERCENT,
  LINE_SIZE_MIN_PERCENT,
  LINE_SIZE_NEUTRAL_PERCENT,
  type LineStyle,
  lineStyleAt,
  withLineStyle,
  withoutLineSetting,
} from '../text/line-styles';
import type { TextItem } from '../text/text-item';
import { PLAIN_STYLE, SPACING_MAX_PERCENT, SPACING_MIN_PERCENT } from '../text/text-style';
import { NamedTile } from './NamedTile';
import styles from './sheets-view.module.css';
import { type ColourPickerPart, SwatchRow } from './TextControls';
import { withStyle } from './text-number-rows';
import { IconBold, IconCapitals, IconEachLine } from './TextPanelIcons';
import { ValueRowControl } from './ValueRowControl';
import { type ValueRow, withShownValue } from './value-rows';

type LineNumbers = { readonly sizePercent: number; readonly spacingPercent: number };

type Props = {
  readonly value: TextItem;
  readonly onChange: (next: TextItem) => void;
  readonly ColourPicker?: ColourPickerPart;
};

const LINE_NAME_MAX_CHARACTERS = 24;
const ELLIPSIS = '…';
const PERCENT_SUFFIX = '%';
const ONE_STEP = 1;
const ONE_PER_SHOWN = 1;
const TEST_PREFIX = 'animate-text-line';

function lineName(text: string, index: number): string {
  const trimmed = text.trim();
  if (trimmed === '') return `Line ${index + 1}`;
  return trimmed.length > LINE_NAME_MAX_CHARACTERS ? `${trimmed.slice(0, LINE_NAME_MAX_CHARACTERS)}${ELLIPSIS}` : trimmed;
}

function lineRows(index: number): readonly ValueRow<LineNumbers>[] {
  const testId = `${TEST_PREFIX}-${index}`;
  return [
    {
      key: 'sizePercent',
      caption: 'Size',
      testId: `${testId}-size`,
      min: LINE_SIZE_MIN_PERCENT,
      max: LINE_SIZE_MAX_PERCENT,
      step: ONE_STEP,
      neutral: LINE_SIZE_NEUTRAL_PERCENT,
      suffix: PERCENT_SUFFIX,
      storedPerShown: ONE_PER_SHOWN,
    },
    {
      key: 'spacingPercent',
      caption: 'Spacing',
      testId: `${testId}-spacing`,
      min: SPACING_MIN_PERCENT,
      max: SPACING_MAX_PERCENT,
      step: ONE_STEP,
      neutral: PLAIN_STYLE.spacingPercent,
      suffix: PERCENT_SUFFIX,
      storedPerShown: ONE_PER_SHOWN,
    },
  ];
}

function LineRow({ value, index, text, onChange, ColourPicker }: Readonly<Props & { index: number; text: string }>): JSX.Element {
  const style = value.style ?? PLAIN_STYLE;
  const own = lineStyleAt(style.lines, index);
  const numbers: LineNumbers = {
    sizePercent: own?.sizePercent ?? LINE_SIZE_NEUTRAL_PERCENT,
    spacingPercent: own?.spacingPercent ?? style.spacingPercent,
  };
  const set = (patch: LineStyle): void => onChange(withStyle(value, { lines: withLineStyle(style.lines, index, patch) }));
  const unset = (key: keyof LineStyle): void => onChange(withStyle(value, { lines: withoutLineSetting(style.lines, index, key) }));
  const bold = own?.bold ?? style.bold;
  const upperCase = own?.upperCase ?? style.upperCase === true;
  const testId = `${TEST_PREFIX}-${index}`;
  return (
    <div role="group" aria-label={`Line ${index + 1}`} data-testid={testId}>
      <span className={styles.label} data-testid={`${testId}-name`}>
        {lineName(text, index)}
      </span>
      {lineRows(index).map((row) => (
        <ValueRowControl
          key={row.key}
          row={row}
          stored={numbers[row.key]}
          onShown={(raw) => set({ [row.key]: withShownValue(row, numbers, raw)[row.key] } as LineStyle)}
          onReset={() => unset(row.key)}
          onRelease={() => undefined}
        />
      ))}
      <SwatchRow
        label={`Colour of line ${index + 1}`}
        testId={`${testId}-colour`}
        value={own?.colour ?? value.colour}
        ColourPicker={ColourPicker}
        onPick={(colour) => set({ colour })}
      />
      <div className={styles.tiles} role="group" aria-label={`Letters of line ${index + 1}`}>
        <NamedTile name="Bold" icon={IconBold} testId={`${testId}-bold`} chosen={bold} onChoose={() => set({ bold: !bold })} />
        <NamedTile
          name="Capitals"
          icon={IconCapitals}
          testId={`${testId}-capitals`}
          chosen={upperCase}
          onChoose={() => set({ upperCase: !upperCase })}
        />
      </div>
    </div>
  );
}

export function LineStyleRows({ value, onChange, ColourPicker }: Readonly<Props>): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const texts = splitLines(value.words);
  if (texts.length < 2) return null;
  return (
    <>
      <div className={styles.tiles}>
        <NamedTile
          name="Style each line"
          icon={IconEachLine}
          testId={`${TEST_PREFIX}s-toggle`}
          chosen={open}
          onChoose={() => setOpen(!open)}
        />
      </div>
      {open &&
        texts.map((text, index) => (
          <LineRow key={index} value={value} index={index} text={text} onChange={onChange} ColourPicker={ColourPicker} />
        ))}
    </>
  );
}
