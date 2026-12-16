import { type AudioClip, audioDurationMs, MIN_CLIP_MS, NO_FADE_MS, withFadesFitted } from '../../legacy/cutting-room/model/timeline';
import { useAnimateAudio } from '../../rows/audio-store';
import { assignClip, trackOfClip, useTracks } from '../../tracks/track-store';
import { setNoise, useSoundSettings } from '../sound-settings';

let splitNumber = 0;

function splitId(): string {
  splitNumber += 1;
  return `animate-audio-split-${Date.now().toString(36)}-${splitNumber}`;
}

export function audioHalves(clip: AudioClip, atMs: number, secondId: string): readonly [AudioClip, AudioClip] | null {
  const localMs = atMs - clip.startMs;
  if (localMs < MIN_CLIP_MS || audioDurationMs(clip) - localMs < MIN_CLIP_MS) return null;
  const cutMs = clip.inMs + localMs;
  const first = withFadesFitted({ ...clip, outMs: cutMs, fadeOutMs: NO_FADE_MS });
  const second = withFadesFitted({ ...clip, id: secondId, inMs: cutMs, startMs: atMs, fadeInMs: NO_FADE_MS });
  return [first, second];
}

export function splitAudioClip(id: string, atMs: number): void {
  const clip = useAnimateAudio.getState().clips.find((one) => one.id === id);
  const halves = clip ? audioHalves(clip, atMs, splitId()) : null;
  if (!halves) return;
  const [first, second] = halves;
  const trackId = trackOfClip(useTracks.getState(), 'audio', id);
  const noise = useSoundSettings.getState().noise[id];
  useAnimateAudio.setState((state) => ({ clips: state.clips.flatMap((one) => (one.id === id ? [first, second] : [one])) }));
  assignClip(second.id, trackId);
  if (noise !== undefined) setNoise(second.id, noise);
}
