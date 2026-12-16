import { useAnimateText } from '../../packages/text';
import { useAnimateAudio } from '../rows/audio-store';
import { type FlagSource, useStoresFlag } from '../use-stores-flag';
import { useVideoClips } from '../video-clips';
import { hasSelectedClip } from './clip-clipboard';

export const CLIP_SELECTION_SOURCES: readonly FlagSource[] = [useVideoClips, useAnimateText, useAnimateAudio];

export function useClipSelected(): boolean {
  return useStoresFlag(CLIP_SELECTION_SOURCES, hasSelectedClip);
}
