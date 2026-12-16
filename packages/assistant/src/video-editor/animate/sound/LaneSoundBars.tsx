import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { SoundSource } from '../legacy/cutting-room/lanes/window-math';
import { requestWave, subscribeWave, wavePeaks } from '../legacy/cutting-room/waves/wave-cache';
import { soundKey } from '../legacy/cutting-room/waves/wave-sources';
import { inMsOf, isPlayable, kindOf, speedOf, useVideoClips, type VideoClip, volumeOf } from '../video-clips';
import { SoundBars, type SoundLevel } from './SoundBars';
import { decodedBlob, usePeaks } from './sound-peaks';
import { useSoundSettings } from './sound-settings';
import { VolumeLineLayer } from './VolumeLineEditor';

const MS_PER_SECOND = 1000;
const MUSIC_RATE = 1;

function useFilePeaks(source: SoundSource) {
  const { from, id } = source;
  const key = soundKey(source);
  useEffect(() => requestWave({ from, id }), [from, id]);
  const subscribe = useCallback((listener: () => void) => subscribeWave(key, listener), [key]);
  const read = useCallback(() => wavePeaks(key), [key]);
  return useSyncExternalStore(subscribe, read, read);
}

type MusicProps = {
  readonly source: SoundSource;
  readonly inMs: number;
  readonly lengthMs: number;
  readonly widthPx: number;
  readonly level: SoundLevel;
};

export function MusicSoundBars({ source, inMs, lengthMs, widthPx, level }: MusicProps): JSX.Element | null {
  const peaks = useFilePeaks(source);
  return (
    <SoundBars
      peaks={peaks}
      inMs={inMs}
      rate={MUSIC_RATE}
      lengthMs={lengthMs}
      widthPx={widthPx}
      level={level}
      testId="animate-music-bars"
    />
  );
}

export function VideoSoundBars({ clip, widthPx }: Readonly<{ clip: VideoClip; widthPx: number }>): JSX.Element | null {
  const isVideo = kindOf(clip) === 'video' && isPlayable(clip);
  const peaks = usePeaks(isVideo ? `video:${clip.url}` : null, () =>
    fetch(clip.url)
      .then((response) => response.blob())
      .then(decodedBlob),
  );
  const line = useSoundSettings((state) => state.lines?.[clip.id]);
  const picked = useVideoClips((state) => state.selectedId === clip.id);
  if (!isVideo) return null;
  const lengthMs = clip.seconds * MS_PER_SECOND;
  const level: SoundLevel = { volume: clip.muted ? 0 : volumeOf(clip), fadeInMs: 0, fadeOutMs: 0, line };
  return (
    <>
      <VolumeLineLayer clipId={clip.id} lengthMs={lengthMs} pixelsPerSecond={widthPx / Math.max(0.001, clip.seconds)} picked={picked} />
      <SoundBars
        peaks={peaks}
        inMs={inMsOf(clip)}
        rate={speedOf(clip)}
        lengthMs={clip.seconds * MS_PER_SECOND}
        widthPx={widthPx}
        level={level}
        band="bottom"
        testId="animate-video-bars"
      />
    </>
  );
}
