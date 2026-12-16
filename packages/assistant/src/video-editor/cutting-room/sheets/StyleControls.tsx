import type { TextItem } from '../text/text-item';
import { PLAIN_STYLE, type TextStyle } from '../text/text-style';
import { LetterBoxControls } from './LetterBoxControls';
import { NamedTile } from './NamedTile';
import styles from './sheets-view.module.css';
import type { StylePart } from './style-parts';
import { type ColourPickerPart, SwatchRow } from './TextControls';
import {
  ANGLE_ROW,
  EFFECT_SIZE_ROW,
  numbersOf,
  OPACITY_ROW,
  SPACING_ROW,
  type TextNumbers,
  withNumbers,
  withStyle,
} from './text-number-rows';
import { EFFECT_ICONS, IconBold, IconFlowing, IconItalic, IconNoEffect, IconSolidColour, type PanelIcon } from './TextPanelIcons';
import { EFFECT_TILES, effectOf, GRADIENT_PRESETS, presetGradient, presetOf, presetPaint } from './text-style-options';
import { ValueRowControl } from './ValueRowControl';
import { type ValueRow, withNeutralValue, withShownValue } from './value-rows';

const NONE = 'none';

type Props = {
  readonly value: TextItem;
  readonly onChange: (next: TextItem) => void;
  readonly onDone: () => void;
  readonly ColourPicker?: ColourPickerPart;
  readonly part?: StylePart;
};

export function StyleControls({ value, onChange, onDone, ColourPicker, part }: Readonly<Props>): JSX.Element {
  const style = value.style ?? PLAIN_STYLE;
  const pick = (patch: Partial<TextStyle>) => {
    onChange(withStyle(value, patch));
    onDone();
  };
  const iconOf = (icon: PanelIcon): PanelIcon | undefined => (part === undefined ? undefined : icon);
  const letters = part === undefined || part === 'letters';
  const effects = part === undefined || part === 'effect';
  const numbers = numbersOf(value);
  const chosenPreset = presetOf(style.gradient);
  const showRow = (row: ValueRow<TextNumbers>) => (
    <ValueRowControl
      key={row.key}
      row={row}
      stored={numbers[row.key]}
      onShown={(raw) => onChange(withNumbers(value, withShownValue(row, numbers, raw)))}
      onReset={() => {
        onChange(withNumbers(value, withNeutralValue(row, numbers)));
        onDone();
      }}
      onRelease={onDone}
    />
  );
  return (
    <>
      {letters && (
        <div className={styles.tiles} role="group" aria-label="Letters" data-testid="cutting-text-weights">
          <NamedTile
            name="Bold"
            icon={iconOf(IconBold)}
            testId="cutting-text-bold"
            chosen={style.bold}
            onChoose={() => pick({ bold: !style.bold })}
          />
          <NamedTile
            name="Italic"
            icon={iconOf(IconItalic)}
            testId="cutting-text-italic"
            chosen={style.italic}
            onChoose={() => pick({ italic: !style.italic })}
          />
        </div>
      )}
      {letters && showRow(SPACING_ROW)}
      {letters && showRow(OPACITY_ROW)}
      {part !== 'effect' && <LetterBoxControls value={value} onChange={onChange} onDone={onDone} ColourPicker={ColourPicker} part={part} />}
      {letters && <span className={styles.label}>Colour blend</span>}
      {letters && (
        <div className={styles.tiles} role="group" aria-label="Colour blend" data-testid="cutting-text-gradients">
          <NamedTile
            name="Solid"
            icon={iconOf(IconSolidColour)}
            testId={`cutting-text-gradient-${NONE}`}
            chosen={style.gradient === null}
            onChoose={() => pick({ gradient: null })}
          />
          {GRADIENT_PRESETS.map((preset) => (
            <NamedTile
              key={preset.id}
              name={preset.name}
              icon={iconOf(IconSolidColour)}
              paint={presetPaint(preset)}
              testId={`cutting-text-gradient-${preset.id}`}
              chosen={chosenPreset === preset.id}
              onChoose={() => pick({ gradient: presetGradient(preset, style.gradient?.flowing ?? false, numbers.angleDegrees) })}
            />
          ))}
          {style.gradient && (
            <NamedTile
              name="Flowing"
              icon={iconOf(IconFlowing)}
              testId="cutting-text-gradient-flowing"
              chosen={style.gradient.flowing}
              onChoose={() => style.gradient && pick({ gradient: { ...style.gradient, flowing: !style.gradient.flowing } })}
            />
          )}
        </div>
      )}
      {letters && style.gradient && showRow(ANGLE_ROW)}
      {effects && <span className={styles.label}>Effect</span>}
      {effects && (
        <div className={styles.tiles} role="group" aria-label="Effect" data-testid="cutting-text-effects">
          <NamedTile
            name="No effect"
            icon={iconOf(IconNoEffect)}
            testId={`cutting-text-effect-${NONE}`}
            chosen={style.effect === null}
            onChoose={() => pick({ effect: null })}
          />
          {EFFECT_TILES.map((tile) => (
            <NamedTile
              key={tile.kind}
              name={tile.name}
              icon={iconOf(EFFECT_ICONS[tile.kind])}
              testId={`cutting-text-effect-${tile.kind}`}
              chosen={style.effect?.kind === tile.kind}
              onChoose={() => pick({ effect: effectOf(tile.kind, style.effect) })}
            />
          ))}
        </div>
      )}
      {effects && style.effect && (
        <SwatchRow
          label="Effect colour"
          testId="cutting-text-effect-colour"
          value={style.effect.colour}
          ColourPicker={ColourPicker}
          onPick={(colour) => style.effect && pick({ effect: { ...style.effect, colour } })}
        />
      )}
      {effects && style.effect && showRow(EFFECT_SIZE_ROW)}
    </>
  );
}
