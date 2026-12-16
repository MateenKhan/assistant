import type { BeatEdits, SoundSpan } from '../beats/beat-marks';
import type { SoundSource } from '../lanes/window-math';
import { audioDurationMs, clipDurationMs, cutTimesMs, type AudioClip, type Edit, type TakeClip } from './timeline';
import { findItem, withAudioTrack, withVideoLayer } from './tracks';

const MUSIC_RATE = 1;

export type PieceBeats = { readonly source: SoundSource; readonly span: SoundSpan; readonly edits: BeatEdits | undefined };

function takeBeats(clip: TakeClip, startMs: number): PieceBeats {
  return { source: { from: 'take', id: clip.takeId }, span: { startMs, lengthMs: clipDurationMs(clip), inMs: clip.inMs, rate: clip.speed }, edits: clip.beats };
}

function musicBeats(clip: AudioClip): PieceBeats {
  return { source: { from: 'file', id: clip.fileId }, span: { startMs: clip.startMs, lengthMs: audioDurationMs(clip), inMs: clip.inMs, rate: MUSIC_RATE }, edits: clip.beats };
}

export function pieceBeatsOf(edit: Edit, itemId: string): PieceBeats | null {
  const place = findItem(edit, itemId);
  if (!place) return null;
  if (place.kind === 'audio') return musicBeats(place.item);
  if (place.item.kind !== 'take') return null;
  const startMs = place.main ? cutTimesMs(edit.clips)[place.index] : (place.item as TakeClip & { readonly startMs: number }).startMs;
  return takeBeats(place.item, startMs);
}

export function withPieceBeats(edit: Edit, itemId: string, change: (edits: BeatEdits | undefined) => BeatEdits): Edit {
  const place = findItem(edit, itemId);
  if (!place) return edit;
  if (place.kind === 'audio') return withAudioTrack(edit, place.trackId, (items) => items.map((each) => (each.id === itemId ? { ...each, beats: change(each.beats) } : each)));
  if (place.item.kind !== 'take') return edit;
  if (place.main) return { ...edit, clips: edit.clips.map((each) => (each.id === itemId && each.kind === 'take' ? { ...each, beats: change(each.beats) } : each)) };
  return withVideoLayer(edit, place.trackId, (items) => items.map((each) => (each.id === itemId && each.kind === 'take' ? { ...each, beats: change(each.beats) } : each)));
}
