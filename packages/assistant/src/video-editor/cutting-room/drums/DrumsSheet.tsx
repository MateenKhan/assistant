import { IconButton } from '../host/button';
import { IconDelete } from '../host/icons';
import { beatsSwitched, type BeatEdits } from '../beats/beat-marks';
import { withPieceBeats } from '../model/piece-beats';
import { NamedTile } from '../sheets/NamedTile';
import { SheetFrame } from '../sheets/SheetFrame';
import type { ValueRow } from '../sheets/value-rows';
import { ValueRowControl } from '../sheets/ValueRowControl';
import styles from '../sheets/sheets-view.module.css';
import { selectedBeats } from '../tools/beat-tools';
import type { SheetProps } from '../tools/SoundSheets';
import { applyOnce } from '../tools/tool-input';
import { useSoundBeats } from '../waves/use-sound-beats';
import { DRUM_KIT, type DrumSound } from './drum-kit';
import { DEFAULT_DRUM_LEVEL, DEFAULT_DRUM_PATTERN, DEFAULT_DRUM_SOUND, drumHitsOf, type DrumHits } from './drum-hits';
import { DRUM_PATTERNS, type BeatGrid, type DrumPattern } from './drum-patterns';
import { beatGridOf } from './sound-beats';

type LevelValue = { readonly percent: number };

const PERCENT = 100;
const NO_LEVEL = 0;
const SLIDER_STEP = 1;
const UNIT_PER_SHOWN = 1;
const NO_GRID: BeatGrid = { beatsMs: [], downbeatsMs: [] };

const LEVEL_ROW: ValueRow<LevelValue> = { key: 'percent', caption: 'Level', testId: 'cutting-drums-level', min: NO_LEVEL, max: PERCENT, step: SLIDER_STEP, neutral: DEFAULT_DRUM_LEVEL * PERCENT, suffix: '%', storedPerShown: UNIT_PER_SHOWN };

function withDrums(edits: BeatEdits | undefined, drums: DrumHits | undefined): BeatEdits {
  const { drums: _dropped, ...rest } = edits ?? beatsSwitched(edits);
  return drums ? { ...rest, drums } : rest;
}

export function DrumsSheet({ input, selected, close }: Readonly<SheetProps>): JSX.Element | null {
  const beats = selectedBeats({ film: input.film, selected });
  const rhythm = useSoundBeats(beats?.source ?? null);
  if (!beats || selected.kind === 'none') return null;
  const drums = beats.edits?.drums;
  const grid = rhythm && beats.edits ? beatGridOf(rhythm, beats.edits) : NO_GRID;
  const write = (next: DrumHits | undefined) => withPieceBeats(input.film, selected.itemId, (edits) => withDrums(edits, next));
  const choose = (sound: DrumSound, pattern: DrumPattern) => applyOnce(input, write(drumHitsOf(sound, pattern, drums?.level ?? DEFAULT_DRUM_LEVEL, grid)));
  return (
    <SheetFrame title="Drums" testId="cutting-drums-sheet" onKeep={close}>
      <span className={styles.label}>Sound</span>
      <div className={styles.tiles} role="group" aria-label="Drum sound" data-testid="cutting-drums-sounds">
        {DRUM_KIT.map((recipe) => (
          <NamedTile key={recipe.sound} name={recipe.name} testId={`cutting-drums-sound-${recipe.sound}`} chosen={drums?.sound === recipe.sound} onChoose={() => choose(recipe.sound, drums?.pattern ?? DEFAULT_DRUM_PATTERN)} />
        ))}
      </div>
      <span className={styles.label}>Pattern</span>
      <div className={styles.tiles} role="group" aria-label="Drum pattern" data-testid="cutting-drums-patterns">
        {DRUM_PATTERNS.map((row) => (
          <NamedTile key={row.id} name={row.name} testId={`cutting-drums-pattern-${row.id}`} chosen={drums?.pattern === row.id} onChoose={() => choose(drums?.sound ?? DEFAULT_DRUM_SOUND, row.id)} />
        ))}
      </div>
      {drums && (
        <>
          <ValueRowControl
            row={LEVEL_ROW}
            stored={Math.round(drums.level * PERCENT)}
            onShown={(raw) => input.onChange(write({ ...drums, level: Math.min(PERCENT, Math.max(NO_LEVEL, Math.round(raw))) / PERCENT }))}
            onReset={() => input.onChange(write({ ...drums, level: DEFAULT_DRUM_LEVEL }))}
            onRelease={input.onDone}
          />
          <div className={styles.actions}>
            <IconButton icon={IconDelete} label="Remove the drum hits" tone="muted" testId="cutting-drums-off" onClick={() => applyOnce(input, write(undefined))} />
          </div>
        </>
      )}
    </SheetFrame>
  );
}
