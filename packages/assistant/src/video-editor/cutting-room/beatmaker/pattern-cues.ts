import type { DrumCue } from '../drums/drum-schedule';
import type { AudioSchedule } from '../export/audio-schedule';
import { MS_PER_SECOND } from '../model/frames';
import { audioGainAt } from '../model/timeline';
import { forEachPatternHit, PATTERN_HIT_LEVEL } from './beat-pattern';

export function patternCues(schedule: AudioSchedule): DrumCue[] {
  const cues: DrumCue[] = [];
  for (const { clip, playedSeconds } of schedule.music) {
    const pattern = clip.beatmaker;
    if (!pattern) continue;
    forEachPatternHit(pattern, clip.inMs, clip.inMs + playedSeconds * MS_PER_SECOND, (sourceMs, sound) => {
      const filmMs = clip.startMs + sourceMs - clip.inMs;
      cues.push({ sound, atSeconds: filmMs / MS_PER_SECOND, gain: PATTERN_HIT_LEVEL * audioGainAt(clip, filmMs) });
    });
  }
  return cues;
}
