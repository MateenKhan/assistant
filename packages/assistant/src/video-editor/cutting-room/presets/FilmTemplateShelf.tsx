import { useEffect, useState } from 'react';
import { IconButton } from '../host/button';
import { IconDelete, IconRename, IconSavePreset, IconUndo } from '../host/icons';
import { askConfirm } from '../host/notices';
import sheetStyles from '../sheets/sheets-view.module.css';
import { NameField } from '../ui/NameField';
import { type FilmTemplateBody, makeFilmTemplate, templateLengthMs, templateSlotCount } from './film-template';
import styles from './presets-view.module.css';
import { type FilmTemplatePreset, PRESET_MOST_BYTES, presetBytes } from './preset-record';
import { deletePreset, loadPresets, nextPresetName, renamePreset, savePreset, usePresets } from './use-presets';

const SHELF_TEST_ID = 'animate-film-templates';
const SHELF_NAME = 'Film templates';
const NONE_YET = 'None saved yet';
const SAVE_FILM = 'Save film as template';
const UNDO_APPLY = 'Put back the film from before the template';
const TOO_LARGE = 'This film has too many settings to keep as one template. Remove some texts, shots or events and try again.';
const NOTHING_TO_SAVE = 'This film could not be read as a template.';
const MS_PER_SECOND = 1000;
const LENGTH_DIGITS = 1;

export type FilmTemplateShelfProps = {
  readonly current: () => unknown;
  readonly apply: (film: unknown) => boolean;
};

function isFilmTemplate(preset: { readonly kind: string }): preset is FilmTemplatePreset {
  return preset.kind === 'film-template';
}

export function filmTemplateLine(body: FilmTemplateBody): string {
  const slots = templateSlotCount(body);
  const seconds = (templateLengthMs(body) / MS_PER_SECOND).toFixed(LENGTH_DIGITS);
  return `${slots} ${slots === 1 ? 'slot' : 'slots'}, ${seconds} s`;
}

function askToDelete(preset: FilmTemplatePreset): void {
  void askConfirm({
    title: `Delete the template "${preset.name}"?`,
    lines: ['It is removed from this device. This cannot be undone.'],
    confirmLabel: 'Delete template',
    tone: 'danger',
  }).then((accepted) => {
    if (accepted) deletePreset(preset.id);
  });
}

type RowProps = { readonly preset: FilmTemplatePreset; readonly onUse: (preset: FilmTemplatePreset) => void };

function FilmTemplateRow({ preset, onUse }: Readonly<RowProps>): JSX.Element {
  const [renaming, setRenaming] = useState(false);
  const testId = `${SHELF_TEST_ID}-${preset.id}`;
  return (
    <li className={styles.row} data-testid={`${testId}-row`} data-name={preset.name} data-slots={templateSlotCount(preset.body)}>
      {renaming ? (
        <NameField
          value={preset.name}
          label="Name of the template"
          testId={`${testId}-name`}
          onKeep={(name) => {
            renamePreset(preset.id, name);
            setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      ) : (
        <button type="button" className={sheetStyles.tile} aria-pressed={false} data-testid={testId} onClick={() => onUse(preset)}>
          <span className={sheetStyles.tileName}>{preset.name}</span>
          <span className={sheetStyles.label}>{filmTemplateLine(preset.body)}</span>
        </button>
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

export function FilmTemplateShelf({ current, apply }: Readonly<FilmTemplateShelfProps>): JSX.Element {
  const presets = usePresets((state) => state.presets);
  const loaded = usePresets((state) => state.loaded);
  const [naming, setNaming] = useState<FilmTemplateBody | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [before, setBefore] = useState<unknown>(null);
  useEffect(() => {
    if (!loaded) void loadPresets();
  }, [loaded]);
  const templates = presets.filter(isFilmTemplate);
  const startNaming = (): void => {
    const body = makeFilmTemplate(current());
    if (!body) return setRefusal(NOTHING_TO_SAVE);
    if (presetBytes(body) > PRESET_MOST_BYTES) return setRefusal(TOO_LARGE);
    setRefusal(null);
    setNaming(body);
  };
  const use = (preset: FilmTemplatePreset): void => {
    void askConfirm({
      title: `Start from the template "${preset.name}"?`,
      lines: [`It replaces this film. ${filmTemplateLine(preset.body)} wait for your own clips.`],
      confirmLabel: 'Use template',
    }).then((accepted) => {
      if (!accepted) return;
      const previous = current();
      if (apply(preset.body.film)) setBefore(previous);
    });
  };
  return (
    <section className={styles.section} aria-label={SHELF_NAME} data-testid={SHELF_TEST_ID} data-loaded={loaded ? 'true' : 'false'}>
      <header className={styles.sectionHead}>
        <span className={sheetStyles.label}>{SHELF_NAME}</span>
        <span className={sheetStyles.actions}>
          {before !== null && (
            <IconButton
              icon={IconUndo}
              label={UNDO_APPLY}
              testId={`${SHELF_TEST_ID}-undo`}
              onClick={() => {
                apply(before);
                setBefore(null);
              }}
            />
          )}
          <IconButton icon={IconSavePreset} label={SAVE_FILM} testId={`${SHELF_TEST_ID}-save`} onClick={startNaming} />
        </span>
      </header>
      {naming && (
        <NameField
          value={nextPresetName(presets, 'film-template')}
          label="Name of the new template"
          testId={`${SHELF_TEST_ID}-new-name`}
          onKeep={(name) => {
            savePreset('film-template', naming, name);
            setNaming(null);
          }}
          onCancel={() => setNaming(null)}
        />
      )}
      {refusal && (
        <p className={styles.failure} role="alert" data-testid={`${SHELF_TEST_ID}-refusal`}>
          {refusal}
        </p>
      )}
      {templates.length === 0 ? (
        <span className={sheetStyles.label}>{NONE_YET}</span>
      ) : (
        <ul className={styles.list}>
          {templates.map((preset) => (
            <FilmTemplateRow key={preset.id} preset={preset} onUse={use} />
          ))}
        </ul>
      )}
    </section>
  );
}
