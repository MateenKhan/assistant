import { tempoFromBeats } from '../legacy/cutting-room/beatmaker/beat-pattern';
import type { Rhythm } from '../legacy/cutting-room/beats/hyperframes/rhythm';
import { beatGridOf } from '../legacy/cutting-room/drums/sound-beats';
import type { AudioClip } from '../legacy/cutting-room/model/timeline';
import { addBeatAtPlayLine, findBeatsAgain, markAtPlayLine, removeBeatAtPlayLine } from '../legacy/cutting-room/tools/beat-tools';
import { soundSheetNow } from './sound-film';

export function addBeatHere(): void {
  const { input, selected } = soundSheetNow();
  addBeatAtPlayLine(input, selected);
}

export function removeBeatHere(): void {
  const { input, selected } = soundSheetNow();
  removeBeatAtPlayLine(input, selected);
}

export function findBeatsOnceMore(): void {
  const { input, selected } = soundSheetNow();
  findBeatsAgain(input, selected);
}

export function beatMarkAt(playMs: number): boolean {
  const { input, selected } = soundSheetNow();
  return markAtPlayLine({ film: input.film, playMs, selected }) !== null;
}

export function clipTempo(clip: AudioClip, rhythm: Rhythm): number | null {
  const beats = clip.beats ? beatGridOf(rhythm, clip.beats).beatsMs : rhythm.beatsMs;
  return tempoFromBeats(beats);
}
