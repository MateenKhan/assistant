import { MS_PER_SECOND } from '../model/frames';
import { audioGainAt } from '../model/timeline';
import { CURVE_END_SHARE, type AudioSchedule, type MusicCue, type VoiceCue } from '../export/audio-schedule';
import { drumCues } from './drum-schedule';
import { patternCues } from '../beatmaker/pattern-cues';
import { playDrum } from './drum-voice';
import { punchedCurve, punchIsOn } from './punch';
import { shownSourceBeatsWhenFound } from './sound-beats';

export const PUNCH_POINTS_PER_SECOND = 1000;
const MUSIC_RATE = 1;

export async function musicCurve(cue: MusicCue): Promise<Float32Array> {
  const { clip } = cue;
  const beats = clip.beats;
  if (!beats?.on || !punchIsOn(beats.punch)) return cue.curve;
  const shown = await shownSourceBeatsWhenFound({ from: 'file', id: clip.fileId }, beats);
  const span = { fromFilmMs: clip.startMs, playedMs: cue.playedSeconds * MS_PER_SECOND, inMs: clip.inMs, rate: MUSIC_RATE };
  return punchedCurve(span, PUNCH_POINTS_PER_SECOND, (filmMs) => audioGainAt(clip, filmMs), shown, beats.punch, CURVE_END_SHARE);
}

export async function voiceCurve(cue: VoiceCue): Promise<Float32Array | null> {
  const beats = cue.beats;
  if (!beats?.on || !punchIsOn(beats.punch)) return null;
  const shown = await shownSourceBeatsWhenFound({ from: 'take', id: cue.takeId }, beats);
  const span = { fromFilmMs: cue.startSeconds * MS_PER_SECOND, playedMs: (cue.lengthSeconds * MS_PER_SECOND) / cue.rate, inMs: cue.offsetSeconds * MS_PER_SECOND, rate: cue.rate };
  return punchedCurve(span, PUNCH_POINTS_PER_SECOND, () => cue.volume, shown, beats.punch, CURVE_END_SHARE);
}

export function addDrumHits(context: BaseAudioContext, schedule: AudioSchedule): void {
  for (const cue of [...drumCues(schedule), ...patternCues(schedule)]) playDrum(context, cue.sound, cue.atSeconds, cue.gain);
}
