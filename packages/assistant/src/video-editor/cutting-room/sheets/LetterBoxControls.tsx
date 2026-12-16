import type { TextItem } from '../text/text-item';
import { PLAIN_STYLE, type TextBackground, type TextStyle } from '../text/text-style';
import {
  BACKGROUND_ROWS,
  BORDER_ROW,
  type BoxNumbers,
  boxNumbersOf,
  newBackground,
  newBorder,
  newLetterOutline,
  OUTLINE_ROW,
  withBoxNumbers,
} from './box-style-rows';
import { NamedTile } from './NamedTile';
import styles from './sheets-view.module.css';
import type { StylePart } from './style-parts';
import { type ColourPickerPart, SwatchRow } from './TextControls';
import { withStyle } from './text-number-rows';
import { IconCapitals, IconLetterOutline, IconTextBackground, IconTextBorder, type PanelIcon } from './TextPanelIcons';
import { ValueRowControl } from './ValueRowControl';
import { type ValueRow, withNeutralValue, withShownValue } from './value-rows';

type Props = {
  readonly value: TextItem;
  readonly onChange: (next: TextItem) => void;
  readonly onDone: () => void;
  readonly ColourPicker?: ColourPickerPart;
  readonly part?: StylePart;
};

type TileName = 'background' | 'outline' | 'border' | 'capitals';

const ALL_TILES: readonly TileName[] = ['background', 'outline', 'capitals'];

const TILES_OF_PART: Readonly<Record<StylePart, readonly TileName[]>> = {
  letters: ['capitals'],
  background: ['background'],
  border: ['border'],
  outline: ['outline'],
  effect: [],
};

function clearBackground(): TextBackground {
  return { ...newBackground(), opacityPercent: 0 };
}

export function LetterBoxControls({ value, onChange, onDone, ColourPicker, part }: Readonly<Props>): JSX.Element {
  const style = value.style ?? PLAIN_STYLE;
  const pick = (patch: Partial<TextStyle>) => {
    onChange(withStyle(value, patch));
    onDone();
  };
  const numbers = boxNumbersOf(value);
  const showRow = (row: ValueRow<BoxNumbers>) => (
    <ValueRowControl
      key={row.key}
      row={row}
      stored={numbers[row.key]}
      onShown={(raw) => onChange(withBoxNumbers(value, withShownValue(row, numbers, raw)))}
      onReset={() => {
        onChange(withBoxNumbers(value, withNeutralValue(row, numbers)));
        onDone();
      }}
      onRelease={onDone}
    />
  );
  const { background, border, outline } = style;
  const all = part === undefined;
  const iconOf = (icon: PanelIcon): PanelIcon | undefined => (all ? undefined : icon);
  const tiles = all ? ALL_TILES : TILES_OF_PART[part];
  const showBackground = (all || part === 'background') && background;
  const showBorder = all ? background && border : part === 'border' && border;
  const showOutline = (all || part === 'outline') && outline;
  const tile = (name: TileName): JSX.Element => {
    if (name === 'background')
      return (
        <NamedTile
          key={name}
          name="Background"
          icon={iconOf(IconTextBackground)}
          testId="cutting-text-background"
          chosen={Boolean(background)}
          onChoose={() => pick({ background: background ? null : newBackground() })}
        />
      );
    if (name === 'outline')
      return (
        <NamedTile
          key={name}
          name="Outline"
          icon={iconOf(IconLetterOutline)}
          testId="cutting-text-outline"
          chosen={Boolean(outline)}
          onChoose={() => pick({ outline: outline ? null : newLetterOutline() })}
        />
      );
    if (name === 'border')
      return (
        <NamedTile
          key={name}
          name="Border"
          icon={iconOf(IconTextBorder)}
          testId="cutting-text-border"
          chosen={Boolean(border)}
          onChoose={() =>
            pick(border ? { border: null } : { border: newBorder(value.colour), background: background ?? clearBackground() })
          }
        />
      );
    return (
      <NamedTile
        key={name}
        name="Capitals"
        icon={iconOf(IconCapitals)}
        testId="cutting-text-capitals"
        chosen={style.upperCase === true}
        onChoose={() => pick({ upperCase: style.upperCase !== true })}
      />
    );
  };
  return (
    <>
      {tiles.length > 0 && (
        <div className={styles.tiles} role="group" aria-label="Background and outline" data-testid="cutting-text-box-parts">
          {tiles.map(tile)}
        </div>
      )}
      {showBackground && (
        <SwatchRow
          label="Background colour"
          testId="cutting-text-background-colour"
          value={showBackground.colour}
          ColourPicker={ColourPicker}
          onPick={(colour) => pick({ background: { ...showBackground, colour } })}
        />
      )}
      {showBackground && BACKGROUND_ROWS.map(showRow)}
      {all && background && (
        <div className={styles.tiles} role="group" aria-label="Border" data-testid="cutting-text-border-tiles">
          {tile('border')}
        </div>
      )}
      {showBorder && (
        <SwatchRow
          label="Border colour"
          testId="cutting-text-border-colour"
          value={showBorder.colour}
          ColourPicker={ColourPicker}
          onPick={(colour) => pick({ border: { ...showBorder, colour } })}
        />
      )}
      {showBorder && showRow(BORDER_ROW)}
      {showOutline && (
        <SwatchRow
          label="Outline colour"
          testId="cutting-text-outline-colour"
          value={showOutline.colour}
          ColourPicker={ColourPicker}
          onPick={(colour) => pick({ outline: { ...showOutline, colour } })}
        />
      )}
      {showOutline && showRow(OUTLINE_ROW)}
    </>
  );
}
