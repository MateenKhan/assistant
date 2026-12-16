import { create } from 'zustand';
import { type AudioClip, audioClip, audioDurationMs, fittedFadeMs } from '../legacy/cutting-room/model/timeline';

export type KeptSound = {
  readonly fileId: string;
  readonly name: string;
  readonly durationMs: number;
};

type AnimateAudioState = {
  readonly clips: readonly AudioClip[];
  readonly sounds: readonly KeptSound[];
  readonly selectedId: string | null;
};

export const useAnimateAudio = create<AnimateAudioState>(() => ({
  clips: [],
  sounds: [],
  selectedId: null,
}));

let nextId = 0;

export function keepSound(sound: KeptSound): void {
  const { sounds } = useAnimateAudio.getState();
  if (sounds.some((each) => each.fileId === sound.fileId)) return;
  useAnimateAudio.setState({ sounds: [...sounds, sound] });
}

export function placeSound(sound: KeptSound, startMs: number): AudioClip {
  keepSound(sound);
  nextId += 1;
  const clip = audioClip(`animate-audio-${nextId}`, sound.fileId, sound.name, sound.durationMs, Math.max(0, startMs));
  useAnimateAudio.setState((state) => ({
    clips: [...state.clips, clip],
    selectedId: clip.id,
  }));
  return clip;
}

export function changeAudioClip(id: string, change: (clip: AudioClip) => AudioClip): void {
  useAnimateAudio.setState((state) => ({
    clips: state.clips.map((clip) => (clip.id === id ? change(clip) : clip)),
  }));
}

export function removeAudioClip(id: string): void {
  useAnimateAudio.setState((state) => ({
    clips: state.clips.filter((clip) => clip.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  }));
}

export function selectAudioClip(id: string | null): void {
  useAnimateAudio.setState({ selectedId: id });
}

export function selectedAudioClip(state: AnimateAudioState): AudioClip | null {
  return state.clips.find((clip) => clip.id === state.selectedId) ?? state.clips[0] ?? null;
}

export function withFadeIn(clip: AudioClip, fadeMs: number): AudioClip {
  return { ...clip, fadeInMs: fittedFadeMs(clip, fadeMs) };
}

export function withFadeOut(clip: AudioClip, fadeMs: number): AudioClip {
  return { ...clip, fadeOutMs: fittedFadeMs(clip, fadeMs) };
}

export function audioClipsEndMs(clips: readonly AudioClip[]): number {
  return clips.reduce((end, clip) => Math.max(end, clip.startMs + audioDurationMs(clip)), 0);
}
