import { patchAnimate } from '../animate/animate-store';
import { useAnimateAudio } from '../animate/rows/audio-store';
import { clipEdgesMs } from '../animate/tracks/snap-targets';
import { useVideoClips } from '../animate/video-clips';
import { useComposer } from '../packages/composer';
import { useAnimateText } from '../packages/text';

function fitLength(): void {
  const endMs = clipEdgesMs(null).reduce((end, edge) => Math.max(end, edge), 0);
  patchAnimate({ lengthMs: endMs });
}

export function followFilmLength(): () => void {
  fitLength();
  const stops = [
    useVideoClips.subscribe(fitLength),
    useAnimateAudio.subscribe(fitLength),
    useComposer.subscribe(fitLength),
    useAnimateText.subscribe(fitLength),
  ];
  return () => {
    for (const stop of stops) stop();
  };
}
