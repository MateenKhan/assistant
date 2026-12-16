import { ToggleChip, ToggleRow } from '../components/ToggleChip';
import { type ComposerTrack, changeTrack, MAX_TRACK_VOLUME } from '../packages/composer';
import { tileDrawing } from './legacy/cutting-room/equaliser/eq-drawing';
import { type Equaliser, FLAT } from './legacy/cutting-room/equaliser/equaliser';
import { EqualiserGraph } from './legacy/cutting-room/equaliser/equaliser-graph';
import { equaliserOf, READY_SOUNDS, soundsIn } from './legacy/cutting-room/equaliser/sounds';
import { GraphTile, GraphTiles, TILE_DRAWING } from './legacy/cutting-room/host/curve-graph';
import { SliderField } from './rows/audio-field';
import { decibelsOf, decibelsOfVolume, volumeOfDecibels } from './sound/decibels';
import { NOISE_DEFAULT_STRENGTH } from './sound/noise';
import { setNoise, useSoundSettings } from './sound/sound-settings';

const SILENT_DB = -60;
const MOST_DB = decibelsOfVolume(MAX_TRACK_VOLUME);
const DB_STEP = 0.5;
const PERCENT = 100;
const STRENGTH_STEP = 0.05;
const MUSIC_FAMILY = 'music';

const TILE_DRAWINGS: ReadonlyMap<string, string> = new Map(
  READY_SOUNDS.map((row) => [row.id, tileDrawing(equaliserOf(row), TILE_DRAWING)]),
);

export function ComposerTrackSound({ track }: Readonly<{ track: ComposerTrack }>): JSX.Element {
  const strength = useSoundSettings((state) => state.noise[track.id]);
  const equaliser = (track.equaliser as Equaliser | undefined) ?? FLAT;
  const set = (next: Equaliser): void => changeTrack(track.id, (one) => ({ ...one, equaliser: next }));
  const db = decibelsOf(track.volume, SILENT_DB);
  const noiseOn = strength !== undefined;
  return (
    <>
      <SliderField
        label="Level"
        shown={`${db > 0 ? '+' : ''}${db.toFixed(1)} dB`}
        testId={`composer-track-db-${track.id}`}
        value={db}
        min={SILENT_DB}
        max={MOST_DB}
        step={DB_STEP}
        onChange={(value) => changeTrack(track.id, (one) => ({ ...one, volume: volumeOfDecibels(value, SILENT_DB) }))}
      />
      <ToggleRow testId={`composer-track-noise-toggles-${track.id}`}>
        <ToggleChip
          label="Reduce noise"
          pressed={noiseOn}
          testId={`composer-track-noise-${track.id}`}
          onClick={() => setNoise(track.id, noiseOn ? null : NOISE_DEFAULT_STRENGTH)}
        />
      </ToggleRow>
      {noiseOn && (
        <SliderField
          label="Strength"
          shown={`${Math.round(strength * PERCENT)}%`}
          testId={`composer-track-noise-strength-${track.id}`}
          value={strength}
          min={0}
          max={1}
          step={STRENGTH_STEP}
          onChange={(value) => setNoise(track.id, value)}
        />
      )}
      <EqualiserGraph itemId={track.id} equaliser={equaliser} onChange={set} onReset={() => set(FLAT)}>
        <GraphTiles label="Ready-made sounds" testId={`composer-track-eq-tiles-${track.id}`}>
          {soundsIn(MUSIC_FAMILY).map((row) => (
            <GraphTile
              key={row.id}
              name={row.name}
              hint={row.hint}
              drawing={TILE_DRAWINGS.get(row.id) ?? ''}
              testId={`composer-track-eq-tile-${row.id}`}
              pressed={equaliser.sound === row.id}
              onPick={() => set(equaliserOf(row))}
            />
          ))}
        </GraphTiles>
      </EqualiserGraph>
    </>
  );
}
