import { MS_PER_SECOND } from '../model/frames';
import { audioGainAt } from '../model/timeline';
import type { AudioSchedule } from '../export/audio-schedule';
import type { DrumSound } from './drum-kit';
import { forEachHitBetween } from './drum-timing';

export type DrumCue = { readonly sound: DrumSound; readonly atSeconds: number; readonly gain: number };

const MUSIC_RATE = 1;

export function drumCues(schedule: AudioSchedule): DrumCue[] {
  const cues: DrumCue[] = [];
  for (const { clip, playedSeconds } of schedule.music) {
    const drums = clip.beats?.on ? clip.beats.drums : undefined;
    if (!drums) continue;
    forEachHitBetween(drums.hitsMs, { inMs: clip.inMs, rate: MUSIC_RATE, lengthMs: playedSeconds * MS_PER_SECOND }, 0, Number.POSITIVE_INFINITY, (localMs) => {
      const filmMs = clip.startMs + localMs;
      cues.push({ sound: drums.sound, atSeconds: filmMs / MS_PER_SECOND, gain: drums.level * audioGainAt(clip, filmMs) });
    });
  }
  for (const voice of schedule.voices) {
    const drums = voice.beats?.drums;
    if (!drums) continue;
    const span = { inMs: voice.offsetSeconds * MS_PER_SECOND, rate: voice.rate, lengthMs: (voice.lengthSeconds * MS_PER_SECOND) / voice.rate };
    forEachHitBetween(drums.hitsMs, span, 0, Number.POSITIVE_INFINITY, (localMs) => {
      cues.push({ sound: drums.sound, atSeconds: voice.startSeconds + localMs / MS_PER_SECOND, gain: drums.level * voice.volume });
    });
  }
  return cues;
}
