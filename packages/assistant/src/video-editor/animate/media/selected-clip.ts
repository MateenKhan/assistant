import { useAnimate } from '../animate-store';
import { clipAt, useVideoClips, type VideoClip } from '../video-clips';

const MS_PER_SECOND = 1000;

export type SelectedClip = {
  readonly clip: VideoClip;
  readonly localS: number;
} | null;

export function useSelectedClip(): SelectedClip {
  const clips = useVideoClips((state) => state.clips);
  const selectedId = useVideoClips((state) => state.selectedId);
  const playS = useAnimate((state) => state.playMs) / MS_PER_SECOND;
  const clip = clips.find((each) => each.id === selectedId) ?? clipAt(clips, playS);
  if (!clip) return null;
  return {
    clip,
    localS: Math.min(Math.max(playS - clip.startS, 0), clip.seconds),
  };
}

export function playSeconds(): number {
  return useAnimate.getState().playMs / MS_PER_SECOND;
}
