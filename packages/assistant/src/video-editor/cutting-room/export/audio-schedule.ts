import { MS_PER_SECOND } from '../model/frames';
import type { BeatEdits } from '../beats/beat-marks';
import { filmLengthMs } from '../model/film-length';
import { audioDurationMs, audioGainAt, cutTimesMs, type AudioClip, type Edit, type TakeClip } from '../model/timeline';
import { MAIN_AUDIO_TRACK_ID, MAIN_VIDEO_TRACK_ID } from '../model/tracks';
import { isTrackOff } from '../model/track-switches';
import type { Equaliser } from '../equaliser/equaliser';
import { crossFadeOf, type CrossFade, type FadeSpan } from '../model/transitions';

const CURVE_POINTS_PER_SECOND = 50;
export const CURVE_END_SHARE = 0.999;

export type MusicCue = { readonly clip: AudioClip; readonly startSeconds: number; readonly offsetSeconds: number; readonly playedSeconds: number; readonly curve: Float32Array };

export type FadeSeconds = { readonly fromSeconds: number; readonly toSeconds: number };

export type VoiceCue = { readonly takeId: string; readonly startSeconds: number; readonly offsetSeconds: number; readonly lengthSeconds: number; readonly rate: number; readonly volume: number; readonly equaliser?: Equaliser; readonly beats?: BeatEdits; readonly fadeIn?: FadeSeconds; readonly fadeOut?: FadeSeconds };

export type AudioSchedule = { readonly music: readonly MusicCue[]; readonly voices: readonly VoiceCue[] };

export function gainCurve(clip: AudioClip, playedMs: number): Float32Array {
  const points = Math.max(2, Math.ceil((playedMs / MS_PER_SECOND) * CURVE_POINTS_PER_SECOND));
  const curve = new Float32Array(points);
  for (let index = 0; index < points; index += 1) curve[index] = audioGainAt(clip, clip.startMs + (index / (points - 1)) * playedMs * CURVE_END_SHARE);
  return curve;
}

function musicCue(clip: AudioClip, filmMs: number): MusicCue[] {
  const playedMs = Math.min(audioDurationMs(clip), filmMs - clip.startMs);
  if (playedMs <= 0) return [];
  return [{ clip, startSeconds: clip.startMs / MS_PER_SECOND, offsetSeconds: clip.inMs / MS_PER_SECOND, playedSeconds: playedMs / MS_PER_SECOND, curve: gainCurve(clip, playedMs) }];
}

function voiceCue(clip: TakeClip, startMs: number): VoiceCue {
  return { takeId: clip.takeId, startSeconds: startMs / MS_PER_SECOND, offsetSeconds: clip.inMs / MS_PER_SECOND, lengthSeconds: (clip.outMs - clip.inMs) / MS_PER_SECOND, rate: clip.speed, volume: clip.volume, ...(clip.equaliser ? { equaliser: clip.equaliser } : {}), ...(clip.beats?.on ? { beats: clip.beats } : {}) };
}

const SILENT_SHARE = 0;
const FULL_SHARE = 1;

function rampShare(span: FadeSeconds | undefined, atSeconds: number, rising: boolean): number {
  if (!span) return FULL_SHARE;
  const length = span.toSeconds - span.fromSeconds;
  const reached = length <= 0 ? (atSeconds >= span.toSeconds ? FULL_SHARE : SILENT_SHARE) : Math.min(FULL_SHARE, Math.max(SILENT_SHARE, (atSeconds - span.fromSeconds) / length));
  return rising ? reached : FULL_SHARE - reached;
}

export function crossFadedCurve(curve: Float32Array, cue: VoiceCue): Float32Array {
  if (!cue.fadeIn && !cue.fadeOut) return curve;
  const spanSeconds = cue.lengthSeconds / cue.rate;
  const last = curve.length - 1;
  const faded = new Float32Array(curve.length);
  for (let index = 0; index < curve.length; index += 1) {
    const atSeconds = cue.startSeconds + (last > 0 ? (index / last) * spanSeconds : 0);
    faded[index] = curve[index] * rampShare(cue.fadeIn, atSeconds, true) * rampShare(cue.fadeOut, atSeconds, false);
  }
  return faded;
}

function fadeSeconds(span: FadeSpan): FadeSeconds {
  return { fromSeconds: span.fromMs / MS_PER_SECOND, toSeconds: span.toMs / MS_PER_SECOND };
}

function crossFaded(cue: VoiceCue, fade: CrossFade): VoiceCue {
  if (!fade.fadeIn && !fade.fadeOut) return cue;
  const early = fade.earlyMs / MS_PER_SECOND;
  const late = fade.lateMs / MS_PER_SECOND;
  return {
    ...cue,
    startSeconds: cue.startSeconds - early,
    offsetSeconds: cue.offsetSeconds - early * cue.rate,
    lengthSeconds: cue.lengthSeconds + (early + late) * cue.rate,
    ...(fade.fadeIn ? { fadeIn: fadeSeconds(fade.fadeIn) } : {}),
    ...(fade.fadeOut ? { fadeOut: fadeSeconds(fade.fadeOut) } : {}),
  };
}

export function audioSchedule(edit: Edit, hasSound: (takeId: string) => boolean): AudioSchedule {
  const filmMs = filmLengthMs(edit);
  const mainAudio = isTrackOff(edit, MAIN_AUDIO_TRACK_ID) ? [] : edit.audio;
  const items = [...mainAudio, ...edit.audioLayers.flatMap((track) => (isTrackOff(edit, track.id) ? [] : track.items))];
  const music = items.filter((clip) => clip.startMs < filmMs && clip.volume > 0).flatMap((clip) => musicCue(clip, filmMs));
  const cuts = cutTimesMs(edit.clips);
  const voices: VoiceCue[] = [];
  const mainHeard = !isTrackOff(edit, MAIN_VIDEO_TRACK_ID);
  edit.clips.forEach((clip, index) => {
    if (mainHeard && clip.kind === 'take' && clip.volume > 0 && !clip.reversed && hasSound(clip.takeId)) voices.push(crossFaded(voiceCue(clip, cuts[index]), crossFadeOf(edit, index)));
  });
  for (const track of edit.videoLayers) {
    if (isTrackOff(edit, track.id)) continue;
    for (const item of track.items) if (item.kind === 'take' && item.volume > 0 && !item.reversed && item.startMs < filmMs && hasSound(item.takeId)) voices.push(voiceCue(item, item.startMs));
  }
  return { music, voices };
}

export function cueGainAt(cue: MusicCue, timeSeconds: number): number {
  const local = timeSeconds - cue.startSeconds;
  if (local < 0 || local >= cue.playedSeconds) return 0;
  const position = (local / cue.playedSeconds) * (cue.curve.length - 1);
  const below = Math.floor(position);
  const above = Math.min(cue.curve.length - 1, below + 1);
  return cue.curve[below] + (cue.curve[above] - cue.curve[below]) * (position - below);
}
