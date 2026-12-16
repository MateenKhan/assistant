import { create } from 'zustand';
import type { AudioClip } from '../legacy/cutting-room/model/timeline';
import { heardClip } from './noise';
import { isFlatLine, type VolumeLine } from './volume-line';

type SoundSettings = {
  readonly noise: Readonly<Record<string, number>>;
  readonly evenLoudness: boolean;
  readonly lines?: Readonly<Record<string, VolumeLine>>;
  readonly editingLineId?: string | null;
};

export const useSoundSettings = create<SoundSettings>(() => ({
  noise: {},
  evenLoudness: false,
}));

export function setNoise(clipId: string, strength: number | null): void {
  useSoundSettings.setState((state) => {
    const { [clipId]: _old, ...rest } = state.noise;
    return { noise: strength === null ? rest : { ...rest, [clipId]: strength } };
  });
}

export function setVolumeLine(clipId: string, line: VolumeLine): void {
  useSoundSettings.setState((state) => {
    const { [clipId]: _old, ...rest } = state.lines ?? {};
    return { lines: isFlatLine(line) ? rest : { ...rest, [clipId]: line } };
  });
}

export function editVolumeLine(clipId: string | null): void {
  useSoundSettings.setState({ editingLineId: clipId });
}

export function volumeLineOf(clipId: string): VolumeLine | undefined {
  return useSoundSettings.getState().lines?.[clipId];
}

export function setEvenLoudness(on: boolean): void {
  useSoundSettings.setState({ evenLoudness: on });
}

export function heardClips(clips: readonly AudioClip[]): AudioClip[] {
  const { noise } = useSoundSettings.getState();
  return clips.map((clip) => heardClip(clip, noise[clip.id]));
}
