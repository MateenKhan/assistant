import { useEffect, useMemo, useState } from 'react';
import { useAnimate } from '../animate-store';
import { useAnimateAudio } from '../rows/audio-store';
import { useAnimateBeats } from '../rows/beats-store';
import { beatTimesMs, thinnedBeatsMs } from './beat-grid';

const BEAT_RETRY_MS = 1000;
const BEAT_RETRIES = 10;

function useFilmBeats(): readonly number[] {
  const clips = useAnimateAudio((state) => state.clips);
  const shown = useAnimateBeats((state) => state.shown);
  const [tries, setTries] = useState(0);
  const beats = useMemo(() => (shown ? beatTimesMs() : []), [clips, shown, tries]);
  useEffect(() => setTries(0), [clips]);
  useEffect(() => {
    if (!shown || clips.length === 0 || beats.length > 0 || tries >= BEAT_RETRIES) return undefined;
    const timer = window.setTimeout(() => setTries((count) => count + 1), BEAT_RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [shown, clips, beats, tries]);
  return beats;
}

export function useFilmBeatLinesMs(): readonly number[] {
  const px = useAnimate((state) => state.pxPerSecond);
  const beats = useFilmBeats();
  return useMemo(() => thinnedBeatsMs(beats, px), [beats, px]);
}
