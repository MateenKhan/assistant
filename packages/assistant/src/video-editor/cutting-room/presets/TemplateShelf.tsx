import { useEffect, useMemo, useState } from 'react';
import { IconButton } from '../host/button';
import { IconDelete, IconObjects, IconRename, IconSavePreset } from '../host/icons';
import { askConfirm } from '../host/notices';
import type { Edit } from '../model/timeline';
import { MotionTile } from '../sheets/MotionTile';
import sheetStyles from '../sheets/sheets-view.module.css';
import { readTextItem } from '../text/saved-form';
import { NameField } from '../ui/NameField';
import styles from './presets-view.module.css';
import { PRESET_MOST_BYTES, presetBytes, type TextTemplatePreset } from './preset-record';
import { applyTextTemplate, lanedPiece, lanedPiecesAt, makeTextTemplate, type TextTemplateBody } from './text-template';
import { deletePreset, loadPresets, nextPresetName, renamePreset, savePreset, usePresets } from './use-presets';

const SHELF_TEST_ID = 'cutting-text-my-templates';
const SHELF_NAME = 'My templates';
const SAMPLE_WORDS = 'Abc';
const NONE_YET = 'None saved yet';
const SAVE_ONE = 'Save this text as a template';
const SAVE_ALL = 'Save every text showing now as one template';
const SAVE_ALL_NEEDS_TWO = 'Only one text is showing now';
const TOO_LARGE = 'These texts have too many settings to keep as one template.';

export type TemplateShelfProps = {
  readonly film: Edit;
  readonly playMs: number;
  readonly pieceId: string;
  readonly onApply: (film: Edit, firstId: string) => void;
  readonly newId: () => string;
};

function isTemplate(preset: { readonly kind: string }): preset is TextTemplatePreset {
  return preset.kind === 'text-template';
}

function tileName(preset: TextTemplatePreset): string {
  const count = preset.body.entries.length;
  return count > 1 ? `${preset.name}, ${count} texts` : preset.name;
}

function askToDelete(preset: TextTemplatePreset): void {
  void askConfirm({
    title: `Delete the template "${preset.name}"?`,
    lines: ['It is removed from this device. This cannot be undone.'],
    confirmLabel: 'Delete template',
    tone: 'danger',
  }).then((accepted) => {
    if (accepted) deletePreset(preset.id);
  });
}

type RowProps = { readonly preset: TextTemplatePreset; readonly onUse: (body: TextTemplateBody) => void };

function TemplateRow({ preset, onUse }: Readonly<RowProps>): JSX.Element {
  const [renaming, setRenaming] = useState(false);
  const testId = `cutting-text-my-template-${preset.id}`;
  const sample = useMemo(() => ({ ...readTextItem(preset.body.entries[0].content), words: SAMPLE_WORDS }), [preset]);
  return (
    <li className={styles.row} data-testid={`${testId}-row`} data-name={preset.name} data-count={preset.body.entries.length}>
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
        <MotionTile item={sample} name={tileName(preset)} testId={testId} chosen={false} onChoose={() => onUse(preset.body)} />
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

export function TemplateShelf({ film, playMs, pieceId, onApply, newId }: Readonly<TemplateShelfProps>): JSX.Element {
  const presets = usePresets((state) => state.presets);
  const loaded = usePresets((state) => state.loaded);
  const [naming, setNaming] = useState<TextTemplateBody | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  useEffect(() => {
    if (!loaded) void loadPresets();
  }, [loaded]);
  const templates = presets.filter(isTemplate);
  const showing = lanedPiecesAt(film, playMs);
  const startNaming = (body: TextTemplateBody | null): void => {
    if (!body) return;
    if (presetBytes(body) > PRESET_MOST_BYTES) {
      setRefusal(TOO_LARGE);
      return;
    }
    setRefusal(null);
    setNaming(body);
  };
  const use = (body: TextTemplateBody): void => {
    const applied = applyTextTemplate(film, body, playMs, newId);
    if (applied) onApply(applied.film, applied.firstId);
  };
  return (
    <section className={styles.section} aria-label={SHELF_NAME} data-testid={SHELF_TEST_ID} data-loaded={loaded ? 'true' : 'false'}>
      <header className={styles.sectionHead}>
        <span className={sheetStyles.label}>{SHELF_NAME}</span>
        <span className={sheetStyles.actions}>
          <IconButton
            icon={IconSavePreset}
            label={SAVE_ONE}
            testId={`${SHELF_TEST_ID}-save-one`}
            onClick={() => startNaming(makeTextTemplate(lanedPiece(film, pieceId)))}
          />
          <IconButton
            icon={IconObjects}
            label={showing.length > 1 ? SAVE_ALL : SAVE_ALL_NEEDS_TWO}
            testId={`${SHELF_TEST_ID}-save-all`}
            disabled={showing.length < 2}
            onClick={() => startNaming(makeTextTemplate(showing))}
          />
        </span>
      </header>
      {naming && (
        <NameField
          value={nextPresetName(presets, 'text-template')}
          label="Name of the new template"
          testId={`${SHELF_TEST_ID}-new-name`}
          onKeep={(name) => {
            savePreset('text-template', naming, name);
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
            <TemplateRow key={preset.id} preset={preset} onUse={use} />
          ))}
        </ul>
      )}
    </section>
  );
}
