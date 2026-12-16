import { audioDurationMs } from '../../legacy/cutting-room/model/timeline';
import { useAnimateAudio } from '../../rows/audio-store';
import { soundSourceOf } from '../../rows/beats-store';
import { MusicSoundBars } from '../LaneSoundBars';
import type { PieceBarsProps } from '../sound-piece-kinds';
import { useSoundSettings } from '../sound-settings';

export function AudioPieceBars({ id, widthPx }: PieceBarsProps): JSX.Element | null {
  const clip = useAnimateAudio((state) => state.clips.find((each) => each.id === id) ?? null);
  const line = useSoundSettings((state) => state.lines?.[id]);
  if (!clip || clip.beatmaker) return null;
  return (
    <MusicSoundBars
      source={soundSourceOf(clip)}
      inMs={clip.inMs}
      lengthMs={audioDurationMs(clip)}
      widthPx={widthPx}
      level={{ volume: clip.volume, fadeInMs: clip.fadeInMs, fadeOutMs: clip.fadeOutMs, line }}
    />
  );
}
