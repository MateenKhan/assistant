import { create } from 'zustand';
import { shownBeats } from '../legacy/cutting-room/beats/beat-marks';
import type { AudioClip } from '../legacy/cutting-room/model/timeline';
import { waveBeats } from '../legacy/cutting-room/waves/wave-cache';
import { soundKey } from '../legacy/cutting-room/waves/wave-sources';

type BeatsState = { readonly shown: boolean; readonly snap: boolean };

export const useAnimateBeats = create<BeatsState>(() => ({
  shown: true,
  snap: true,
}));

export const BEAT_SNAP_MS = 120;

export function soundSourceOf(clip: AudioClip): {
  readonly from: 'file';
  readonly id: string;
} {
  return { from: 'file', id: clip.fileId };
}

export function clipBeatsMs(clip: AudioClip, sourceBeats: readonly number[]): number[] {
  const marks: number[] = [];
  const beats = clip.beats?.on ? shownBeats(sourceBeats, clip.beats) : sourceBeats;
  for (const beat of beats) if (beat >= clip.inMs && beat < clip.outMs) marks.push(clip.startMs + beat - clip.inMs);
  return marks;
}

export function filmBeatsMs(clips: readonly AudioClip[], exceptId: string | null = null): number[] {
  const marks: number[] = [];
  for (const clip of clips) {
    if (clip.id === exceptId) continue;
    const found = waveBeats(soundKey(soundSourceOf(clip)));
    if (found) marks.push(...clipBeatsMs(clip, found));
  }
  return marks.sort((a, b) => a - b);
}

export function nearestBeatMs(sorted: readonly number[], ms: number): number | null {
  let best: number | null = null;
  for (const beat of sorted) if (best === null || Math.abs(beat - ms) < Math.abs(best - ms)) best = beat;
  return best;
}
