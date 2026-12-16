import { restoredBeats, type BeatEdits } from '../beats/beat-marks';
import { restoredDrums } from './drum-hits';
import { restoredPunch } from './punch';

export function restoredBeatSound(saved: unknown): BeatEdits | undefined {
  const beats = restoredBeats(saved);
  if (!beats) return undefined;
  const value = saved as { readonly drums?: unknown; readonly punch?: unknown };
  const drums = restoredDrums(value.drums);
  const punch = restoredPunch(value.punch);
  return { ...beats, ...(drums ? { drums } : {}), ...(punch ? { punch } : {}) };
}
