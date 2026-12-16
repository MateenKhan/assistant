import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { PresetsCloudLine } from '../cloud/CloudLine';
import { IconButton } from '../host/button';
import { IconDelete, IconRename, IconSavePreset } from '../host/icons';
import { askConfirm } from '../host/notices';
import { cssFilterFor, NO_FILTER } from '../look/css-filter';
import { NEUTRAL_LOOK } from '../look/look';
import { MotionTile } from '../sheets/MotionTile';
import { SheetFrame } from '../sheets/SheetFrame';
import sheetStyles from '../sheets/sheets-view.module.css';
import type { TextItem } from '../text/text-item';
import type { SheetProps } from '../tools/SoundSheets';
import type { Selected } from '../tools/selected';
import { applyOnce, type ToolsInput } from '../tools/tool-input';
import { NameField } from '../ui/NameField';
import styles from './presets-view.module.css';
import { animationOf, effectOf, KINDS_FOR_TARGET, type PresetTarget, textStyleOf, withPreset } from './preset-pieces';
import type { AnimationBody, EffectBody, Preset, PresetKind, TextStyleBody } from './preset-record';
import { deletePreset, loadPresets, renamePreset, savePreset, usePresets } from './use-presets';

const SHEET_TEST_ID = 'cutting-presets-sheet';
const INTRO = 'Your custom animations, effects and text styles';
const SAMPLE_WORDS = 'Abc';
const NONE_YET = 'None saved yet';
const WARMTH_PART = 'url(';

const SECTION_NAMES: Readonly<Record<PresetKind, string>> = {
  'text-style': 'Text styles',
  animation: 'Animations',
  effect: 'Effects',
  'text-template': 'Templates',
  'film-template': 'Film templates',
};

const SAVE_LABELS: Readonly<Record<PresetKind, string>> = {
  'text-style': "Save this text's style as a preset: font, size, colours, outline, shadow and caption style",
  animation: "Save this text's animation and add-on as a preset",
  effect: "Save this piece's colour, effects, equaliser and speed as a preset",
  'text-template': 'Save this text, or every text showing now, as a template',
  'film-template': 'Save the whole film as a template',
};

const NO_ANIMATION = 'This text has no animation to save';

function targetOf(selected: Selected): PresetTarget {
  if (selected.kind === 'text') return { kind: 'text', piece: selected.piece };
  if (selected.kind === 'picture') return { kind: 'picture', clip: selected.clip };
  return { kind: 'other' };
}

function textStyleSample(body: TextStyleBody): TextItem {
  return {
    words: SAMPLE_WORDS,
    fontId: body.fontId,
    colour: body.colour,
    align: 'centre',
    ...(body.style ? { style: body.style } : {}),
    ...(body.caption ? { caption: body.caption } : {}),
  };
}

function animationSample(body: AnimationBody, target: PresetTarget): TextItem {
  const content = target.kind === 'text' ? target.piece.content : null;
  return {
    words: SAMPLE_WORDS,
    fontId: content?.fontId ?? '',
    colour: content?.colour ?? '',
    align: 'centre',
    motion: { ...body, delayMs: 0, when: 'in' },
  };
}

function effectFilter(body: EffectBody): string {
  const parts = cssFilterFor(body.look ?? NEUTRAL_LOOK, '')
    .split(' ')
    .filter((part) => part !== NO_FILTER && !part.startsWith(WARMTH_PART));
  return parts.length === 0 ? NO_FILTER : parts.join(' ');
}

function saving(kind: PresetKind, target: PresetTarget): (() => void) | null {
  if (kind === 'text-style' && target.kind === 'text') return () => savePreset('text-style', textStyleOf(target.piece));
  if (kind === 'animation' && target.kind === 'text') {
    const body = animationOf(target.piece);
    return body ? () => savePreset('animation', body) : null;
  }
  if (kind === 'effect' && target.kind === 'picture') return () => savePreset('effect', effectOf(target.clip));
  return null;
}

type TileProps = { readonly preset: Preset; readonly target: PresetTarget; readonly onApply: () => void };

function PresetTile({ preset, target, onApply }: Readonly<TileProps>): JSX.Element {
  const testId = `cutting-preset-${preset.id}`;
  const sample = useMemo(
    () =>
      preset.kind === 'text-style'
        ? textStyleSample(preset.body)
        : preset.kind === 'animation'
          ? animationSample(preset.body, target)
          : null,
    [preset, target],
  );
  if (sample) return <MotionTile item={sample} name={preset.name} testId={testId} chosen={false} onChoose={onApply} />;
  const filter: CSSProperties = { filter: preset.kind === 'effect' ? effectFilter(preset.body) : NO_FILTER };
  return (
    <button type="button" className={sheetStyles.tile} aria-pressed={false} data-testid={testId} onClick={onApply}>
      <span className={styles.effectSample} style={filter} aria-hidden="true" />
      <span className={sheetStyles.tileName}>{preset.name}</span>
    </button>
  );
}

function askToDelete(preset: Preset): void {
  void askConfirm({
    title: `Delete the preset "${preset.name}"?`,
    lines: ['It is removed from this device. This cannot be undone.'],
    confirmLabel: 'Delete preset',
    tone: 'danger',
  }).then((accepted) => {
    if (accepted) deletePreset(preset.id);
  });
}

type RowProps = { readonly preset: Preset; readonly target: PresetTarget; readonly input: ToolsInput; readonly itemId: string };

function PresetRow({ preset, target, input, itemId }: Readonly<RowProps>): JSX.Element {
  const [renaming, setRenaming] = useState(false);
  const testId = `cutting-preset-${preset.id}`;
  return (
    <li className={styles.row} data-testid={`${testId}-row`} data-kind={preset.kind} data-name={preset.name}>
      {renaming ? (
        <NameField
          value={preset.name}
          label="Name of the preset"
          testId={`${testId}-name`}
          onKeep={(name) => {
            renamePreset(preset.id, name);
            setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      ) : (
        <PresetTile preset={preset} target={target} onApply={() => applyOnce(input, withPreset(input.film, itemId, preset))} />
      )}
      <IconButton
        icon={IconRename}
        label={`Rename "${preset.name}"`}
        testId={`${testId}-rename`}
        disabled={renaming}
        onClick={() => setRenaming(true)}
      />
      <IconButton icon={IconDelete} label={`Delete "${preset.name}"`} testId={`${testId}-delete`} onClick={() => askToDelete(preset)} />
    </li>
  );
}

type PanelProps = { readonly input: ToolsInput; readonly selected: Selected };

function PresetsPanel({ input, selected }: Readonly<PanelProps>): JSX.Element | null {
  const presets = usePresets((state) => state.presets);
  const loaded = usePresets((state) => state.loaded);
  const failure = usePresets((state) => state.failure);
  useEffect(() => {
    if (!loaded) void loadPresets();
  }, [loaded]);
  const target = targetOf(selected);
  if (selected.kind !== 'text' && selected.kind !== 'picture') return null;
  const { itemId } = selected;
  return (
    <SheetFrame title="Presets" testId={SHEET_TEST_ID} onKeep={input.onDone}>
      <p className={styles.intro}>{INTRO}</p>
      <PresetsCloudLine />
      {failure && (
        <p className={styles.failure} role="alert" data-testid="cutting-presets-failure">
          {failure}
        </p>
      )}
      {KINDS_FOR_TARGET[target.kind].map((kind) => {
        const save = saving(kind, target);
        const ofKind = presets.filter((each) => each.kind === kind);
        return (
          <section
            key={kind}
            className={styles.section}
            aria-label={SECTION_NAMES[kind]}
            data-testid={`cutting-presets-${kind}`}
            data-loaded={loaded ? 'true' : 'false'}
          >
            <header className={styles.sectionHead}>
              <span className={sheetStyles.label}>{SECTION_NAMES[kind]}</span>
              <IconButton
                icon={IconSavePreset}
                label={save ? SAVE_LABELS[kind] : NO_ANIMATION}
                testId={`cutting-presets-save-${kind}`}
                disabled={!save}
                onClick={() => save?.()}
              />
            </header>
            {ofKind.length === 0 ? (
              <span className={sheetStyles.label}>{NONE_YET}</span>
            ) : (
              <ul className={styles.list}>
                {ofKind.map((preset) => (
                  <PresetRow key={preset.id} preset={preset} target={target} input={input} itemId={itemId} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </SheetFrame>
  );
}

export function PresetsSheet({ input, selected }: Readonly<SheetProps>): JSX.Element {
  return <PresetsPanel input={input} selected={selected} />;
}
