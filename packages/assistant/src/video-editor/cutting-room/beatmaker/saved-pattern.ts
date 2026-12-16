import type { AudioClip } from '../model/timeline';
import { restoredPattern } from './beat-pattern';

export function withSavedPattern(clip: AudioClip): AudioClip {
  if (!('beatmaker' in clip)) return clip;
  const { beatmaker, ...rest } = clip as AudioClip & { readonly beatmaker?: unknown };
  const kept = restoredPattern(beatmaker);
  return kept ? { ...rest, beatmaker: kept } : rest;
}
