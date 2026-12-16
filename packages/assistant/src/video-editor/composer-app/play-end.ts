import { patchAnimate, togglePlay, useAnimate } from '../animate/animate-store';
import { useAnimateAudio } from '../animate/rows/audio-store';
import { clipEdgesMs } from '../animate/tracks/snap-targets';
import { useComposer } from '../packages/composer';

const AT_END_MS = 1;

export function playEndMs(): number {
  const { lengthMs } = useAnimate.getState();
  let lastMs = 0;
  for (const edgeMs of clipEdgesMs(null)) lastMs = Math.max(lastMs, edgeMs);
  return lastMs > 0 ? Math.min(lengthMs, lastMs) : lengthMs;
}

export function watchPlayEnd(onChange: () => void): () => void {
  const stops = [
    useComposer.subscribe(onChange),
    useAnimateAudio.subscribe(onChange),
    useAnimate.subscribe((now, before) => now.lengthMs !== before.lengthMs && onChange()),
  ];
  return () => stops.forEach((stop) => stop());
}

export function toggleComposerPlay(): void {
  const { playing, playMs } = useAnimate.getState();
  if (!playing && playMs >= playEndMs() - AT_END_MS) patchAnimate({ playMs: 0 });
  togglePlay();
}
