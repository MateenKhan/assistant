import { useEffect, useState } from 'react';
import { type ComposerTrack, loadComposerRender, MS_PER_SECOND, useComposer, useComposerUi } from '../../packages/composer';
import { SoundBars } from './SoundBars';
import { usePeaks } from './sound-peaks';
import { useSoundSettings } from './sound-settings';
import { VolumeLineLayer } from './VolumeLineEditor';

const SETTLE_MS = 400;
const WHOLE_RATE = 1;

function soundKeyOf(track: ComposerTrack, samples: unknown): string {
  const { instrument, octave, bpm, loopMs, lengthMs, notes, equaliser } = track;
  return `track:${JSON.stringify({ instrument, octave, bpm, loopMs, lengthMs, notes, equaliser, samples })}`;
}

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [value]);
  return settled;
}

async function renderedTrack(track: ComposerTrack): Promise<AudioBuffer | null> {
  const [{ renderMusic }] = await Promise.all([loadComposerRender()]);
  const music = useComposer.getState();
  return renderMusic({
    ...music,
    tracks: [{ ...track, startMs: 0, volume: 1, muted: false, solo: false }],
  });
}

export function TrackSoundBars({ track, widthPx }: Readonly<{ track: ComposerTrack; widthPx: number }>): JSX.Element | null {
  const samples = useComposer((state) => state.samples);
  const key = useSettled(track.notes.length > 0 ? soundKeyOf(track, samples) : '');
  const peaks = usePeaks(key === '' ? null : key, () => renderedTrack(track));
  const line = useSoundSettings((state) => state.lines?.[track.id]);
  const picked = useComposerUi((state) => state.selectedTrackId === track.id);
  const pixelsPerSecond = track.lengthMs > 0 ? (widthPx / track.lengthMs) * MS_PER_SECOND : 1;
  return (
    <>
      <VolumeLineLayer clipId={track.id} lengthMs={track.lengthMs} pixelsPerSecond={pixelsPerSecond} picked={picked} />
      <SoundBars
        peaks={peaks}
        inMs={0}
        rate={WHOLE_RATE}
        lengthMs={track.lengthMs}
        widthPx={widthPx}
        level={{ volume: Math.min(1, track.volume), fadeInMs: 0, fadeOutMs: 0, line }}
        ink="light"
        testId="animate-track-bars"
      />
    </>
  );
}
