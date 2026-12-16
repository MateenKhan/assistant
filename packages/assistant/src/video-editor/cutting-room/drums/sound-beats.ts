import { shownBeats, type BeatEdits } from '../beats/beat-marks';
import type { Rhythm } from '../beats/hyperframes/rhythm';
import type { SoundFrom, SoundSource } from '../lanes/window-math';
import { rhythmWhenFound, waveBeats } from '../waves/wave-cache';
import { soundKey } from '../waves/wave-sources';
import type { BeatGrid } from './drum-patterns';

type Shown = { readonly key: string; found: readonly number[] | null; shown: readonly number[] | null };

const shownByEdits = new WeakMap<BeatEdits, Shown>();
const NO_ADDED: readonly number[] = [];

export function beatGridOf(rhythm: Rhythm, edits: BeatEdits): BeatGrid {
  return { beatsMs: shownBeats(rhythm.beatsMs, edits), downbeatsMs: shownBeats(rhythm.downbeatsMs, { ...edits, added: NO_ADDED }) };
}

export function shownSourceBeats(from: SoundFrom, id: string, edits: BeatEdits): readonly number[] | null {
  let kept = shownByEdits.get(edits);
  if (!kept) {
    kept = { key: soundKey({ from, id }), found: null, shown: null };
    shownByEdits.set(edits, kept);
  }
  const found = waveBeats(kept.key);
  if (!found) return null;
  if (kept.found !== found) {
    kept.found = found;
    kept.shown = shownBeats(found, edits);
  }
  return kept.shown;
}

export async function shownSourceBeatsWhenFound(source: SoundSource, edits: BeatEdits): Promise<readonly number[]> {
  const rhythm = await rhythmWhenFound(source);
  return rhythm ? shownBeats(rhythm.beatsMs, edits) : [];
}
