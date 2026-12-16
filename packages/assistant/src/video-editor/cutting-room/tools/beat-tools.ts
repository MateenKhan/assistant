import { beatsFoundAgain, beatsSwitched, marksInSpan, nearestIndex, ON_MARK_MS, shownBeats, sourceMsOfFilm, withMarkAdded, withMarkMoved, withMarkRemoved } from '../beats/beat-marks';
import { pieceBeatsOf, withPieceBeats, type PieceBeats } from '../model/piece-beats';
import { waveBeats } from '../waves/wave-cache';
import { soundKey } from '../waves/wave-sources';
import type { Selected } from './selected';
import { applyOnce, type ToolsInput } from './tool-input';

type Context = { readonly film: ToolsInput['film']; readonly playMs: number; readonly selected: Selected };

const NOTHING_FOUND: readonly number[] = [];

export function selectedBeats({ film, selected }: Pick<Context, 'film' | 'selected'>): PieceBeats | null {
  return selected.kind === 'music' || selected.kind === 'picture' ? pieceBeatsOf(film, selected.itemId) : null;
}

export function beatsAreOn(context: Pick<Context, 'film' | 'selected'>): boolean {
  return selectedBeats(context)?.edits?.on === true;
}

function foundBeats(beats: PieceBeats): readonly number[] {
  return waveBeats(soundKey(beats.source)) ?? NOTHING_FOUND;
}

export function playLineInside({ playMs }: Pick<Context, 'playMs'>, beats: PieceBeats): boolean {
  return playMs >= beats.span.startMs && playMs <= beats.span.startMs + beats.span.lengthMs;
}

export function markAtPlayLine(context: Context): number | null {
  const beats = selectedBeats(context);
  if (!beats?.edits?.on) return null;
  const marks = marksInSpan(shownBeats(foundBeats(beats), beats.edits), beats.span);
  const index = nearestIndex(marks, context.playMs);
  return index >= 0 && Math.abs(marks[index] - context.playMs) <= ON_MARK_MS ? sourceMsOfFilm(beats.span, marks[index]) : null;
}

function changeBeats(input: ToolsInput, selected: Selected, change: (beats: PieceBeats) => Parameters<typeof withPieceBeats>[2]): void {
  const beats = selectedBeats({ film: input.film, selected });
  if (!beats || selected.kind === 'none') return;
  applyOnce(input, withPieceBeats(input.film, selected.itemId, change(beats)));
}

export function switchBeats(input: ToolsInput, selected: Selected): void {
  changeBeats(input, selected, () => beatsSwitched);
}

export function addBeatAtPlayLine(input: ToolsInput, selected: Selected): void {
  changeBeats(input, selected, (beats) => (edits) => withMarkAdded(edits ?? beatsSwitched(edits), foundBeats(beats), sourceMsOfFilm(beats.span, input.playMs)));
}

export function removeBeatAtPlayLine(input: ToolsInput, selected: Selected): void {
  const sourceMs = markAtPlayLine({ film: input.film, playMs: input.playMs, selected });
  if (sourceMs === null) return;
  changeBeats(input, selected, (beats) => (edits) => withMarkRemoved(edits ?? beatsSwitched(edits), foundBeats(beats), sourceMs));
}

export function findBeatsAgain(input: ToolsInput, selected: Selected): void {
  changeBeats(input, selected, () => beatsFoundAgain);
}

export function withBeatMoved(film: ToolsInput['film'], itemId: string, fromSourceMs: number, toSourceMs: number): ToolsInput['film'] {
  const beats = pieceBeatsOf(film, itemId);
  if (!beats?.edits?.on) return film;
  return withPieceBeats(film, itemId, (edits) => withMarkMoved(edits ?? beatsSwitched(edits), foundBeats(beats), fromSourceMs, toSourceMs));
}
