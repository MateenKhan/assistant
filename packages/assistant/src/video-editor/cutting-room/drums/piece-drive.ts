import { audioDurationMs, audioGainAt, type AudioClip, type TakeClip } from '../model/timeline';
import type { BeatEdits } from '../beats/beat-marks';
import type { SoundFrom } from '../lanes/window-math';
import { driveDrums, stopDrums } from './live-drums';
import { punchGainAt, punchIsOn } from './punch';
import { shownSourceBeats } from './sound-beats';

const UNCHANGED = 1;
const MUSIC_RATE = 1;
const span = { inMs: 0, rate: MUSIC_RATE, lengthMs: 0 };

function livePunch(from: SoundFrom, id: string, beats: BeatEdits, sourceMs: number, rate: number): number {
  if (!punchIsOn(beats.punch)) return UNCHANGED;
  const shown = shownSourceBeats(from, id, beats);
  return shown ? punchGainAt(shown, beats.punch, sourceMs, rate) : UNCHANGED;
}

export function musicBeatGain(clip: AudioClip, ms: number, playing: boolean, silenced: boolean): number {
  const beats = clip.beats;
  if (!beats?.on) {
    stopDrums(clip.id);
    return UNCHANGED;
  }
  const localMs = ms - clip.startMs;
  span.inMs = clip.inMs;
  span.rate = MUSIC_RATE;
  span.lengthMs = audioDurationMs(clip);
  const inside = localMs >= 0 && localMs < span.lengthMs;
  driveDrums(clip.id, silenced ? undefined : beats.drums, span, localMs, playing && inside, audioGainAt(clip, ms));
  return livePunch('file', clip.fileId, beats, clip.inMs + localMs, MUSIC_RATE);
}

export function takeBeatGain(clip: TakeClip, localMs: number, playing: boolean, silenced: boolean): number {
  const beats = clip.beats;
  if (!beats?.on) {
    stopDrums(clip.id);
    return UNCHANGED;
  }
  span.inMs = clip.inMs;
  span.rate = clip.speed;
  span.lengthMs = (clip.outMs - clip.inMs) / clip.speed;
  driveDrums(clip.id, silenced || clip.volume <= 0 ? undefined : beats.drums, span, localMs, playing, clip.volume);
  return livePunch('take', clip.takeId, beats, clip.inMs + localMs * clip.speed, clip.speed);
}

export function silenceBeatSound(clipId: string): void {
  stopDrums(clipId);
}
