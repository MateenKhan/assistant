import { create } from 'zustand';
import type { JobMusic } from '../export/film-job';
import type { Edit } from '../model/timeline';
import { useCutting } from '../model/edit-store';
import { evenLoudness, TARGET_LUFS } from './even-loudness';

export type LoudnessReading = { readonly status: 'idle' | 'measuring' | 'measured' | 'silent' | 'failed'; readonly beforeLufs: number | null; readonly afterLufs: number | null; readonly gain: number };

const NO_READING: LoudnessReading = { status: 'idle', beforeLufs: null, afterLufs: null, gain: 1 };

export const useFilmLoudness = create<LoudnessReading>(() => NO_READING);

export function withEvenLoudness(edit: Edit, on: boolean): Edit {
  const { evenLoudness: _old, ...rest } = edit;
  return on ? { ...rest, evenLoudness: true } : rest;
}

export function restoredEvenLoudness(saved: unknown): boolean {
  return saved === true;
}

export function levelledMusic(edit: Edit, music: JobMusic | null): JobMusic | null {
  if (!edit.evenLoudness || !music) return music;
  return { channels: evenLoudness(music, TARGET_LUFS).channels, sampleRate: music.sampleRate };
}

export function filmLevel(): number {
  return useCutting.getState().history.present.evenLoudness ? useFilmLoudness.getState().gain : 1;
}

export function forgetLoudness(): void {
  useFilmLoudness.setState(NO_READING);
}

export async function measureLoudness(mix: () => Promise<JobMusic | null>): Promise<void> {
  useFilmLoudness.setState({ ...NO_READING, status: 'measuring' });
  try {
    const music = await mix();
    if (!music) {
      useFilmLoudness.setState({ ...NO_READING, status: 'silent' });
      return;
    }
    const result = evenLoudness(music, TARGET_LUFS);
    useFilmLoudness.setState({ status: 'measured', beforeLufs: result.beforeLufs, afterLufs: result.afterLufs, gain: result.gain });
  } catch {
    useFilmLoudness.setState({ ...NO_READING, status: 'failed' });
  }
}
