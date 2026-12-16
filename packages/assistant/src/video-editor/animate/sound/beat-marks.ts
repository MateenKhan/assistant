import { tempoFromBeats } from '../../cutting-room/beatmaker/beat-pattern';
import type { Rhythm } from '../../cutting-room/beats/hyperframes/rhythm';
import { beatGridOf } from '../../cutting-room/drums/sound-beats';
import type { AudioClip } from '../../cutting-room/model/timeline';
import { addBeatAtPlayLine, findBeatsAgain, markAtPlayLine, removeBeatAtPlayLine } from '../../cutting-room/tools/beat-tools';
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
