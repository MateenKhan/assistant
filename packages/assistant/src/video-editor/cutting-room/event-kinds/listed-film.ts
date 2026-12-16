import { expandedEvents, type EventOccurrence, type EventSettings } from '../host/event-list-data';
import { PHONE_RATE } from '../export/film-size';
import { LOOK_KEYS, LOOK_SLIDER_MAX, NEUTRAL_LOOK, clampLook, type Look } from '../look/look';
import { filmLengthMs } from '../model/film-length';
import { MS_PER_SECOND } from '../model/frames';
import { TEXT_START_PLACEMENT, type TextPiece, type TextTrack } from '../model/text-piece';
import type { Edit } from '../model/timeline';
import { overlayPiece } from '../overlays/overlay-piece';
import { overlayRow, OVERLAY_ROWS } from '../overlays/overlay-rows';
import { DEFAULT_TEXT_ITEM } from '../text/text-item';
import type { EventLookSpan } from './event-look';

export const EVENT_LIST_FPS = PHONE_RATE;
export const EVENT_TEXT_TRACK_ID = 'event-list-texts';
export const EVENT_PIECE_PREFIX = 'event-';
export const FLASH_MS = 100;
const NO_BEATS: readonly number[] = [];
export const DEFAULT_SHOWN_SECONDS = 2;

export const EDITOR_KIND = { text: 'text', look: 'look', overlay: 'overlay', flash: 'flash' } as const;
export const SETTING = { words: 'words', seconds: 'seconds', overlay: 'overlay' } as const;

export const DEFAULT_OVERLAY_ID = OVERLAY_ROWS[0].id;
const FLASH_LOOK: Look = { ...NEUTRAL_LOOK, brightness: LOOK_SLIDER_MAX };

function numberSetting(settings: EventSettings, key: string, fallback: number): number {
  const value = Number(settings[key]);
  return Number.isFinite(value) ? value : fallback;
}

export function lookOfSettings(settings: EventSettings): Look {
  const [brightness, contrast, saturation, warmth] = LOOK_KEYS.map((key) => numberSetting(settings, key, NEUTRAL_LOOK[key]));
  return clampLook({ brightness, contrast, saturation, warmth });
}

function shownMs(occurrence: EventOccurrence, nextOfRowMs: number): number {
  const wanted = Math.max(0, numberSetting(occurrence.settings, SETTING.seconds, DEFAULT_SHOWN_SECONDS)) * MS_PER_SECOND;
  return Math.max(1, Math.min(wanted, nextOfRowMs - occurrence.atSeconds * MS_PER_SECOND));
}

function pieceOf(occurrence: EventOccurrence, lengthMs: number): TextPiece | null {
  const id = `${EVENT_PIECE_PREFIX}${occurrence.rowId}-${occurrence.turn}`;
  const startMs = occurrence.atSeconds * MS_PER_SECOND;
  if (occurrence.kindId === EDITOR_KIND.text) return { id, startMs, lengthMs, content: { ...DEFAULT_TEXT_ITEM, words: occurrence.settings[SETTING.words] ?? DEFAULT_TEXT_ITEM.words }, placement: TEXT_START_PLACEMENT };
  if (occurrence.kindId !== EDITOR_KIND.overlay) return null;
  const row = overlayRow(occurrence.settings[SETTING.overlay] ?? DEFAULT_OVERLAY_ID);
  return row ? { ...overlayPiece(id, startMs, row), lengthMs } : null;
}

function nextTimesByRow(occurrences: readonly EventOccurrence[]): Map<EventOccurrence, number> {
  const next = new Map<EventOccurrence, number>();
  const last = new Map<string, EventOccurrence>();
  for (const occurrence of occurrences) {
    const before = last.get(occurrence.rowId);
    if (before) next.set(before, occurrence.atSeconds * MS_PER_SECOND);
    last.set(occurrence.rowId, occurrence);
  }
  return next;
}

function lookSpans(occurrences: readonly EventOccurrence[], endMs: number): EventLookSpan[] {
  const switches = occurrences.filter((occurrence) => occurrence.kindId === EDITOR_KIND.look);
  return switches.map((occurrence, index) => ({ startMs: occurrence.atSeconds * MS_PER_SECOND, endMs: index + 1 < switches.length ? switches[index + 1].atSeconds * MS_PER_SECOND : Math.max(endMs, occurrence.atSeconds * MS_PER_SECOND), look: lookOfSettings(occurrence.settings) }));
}

function flashSpans(occurrences: readonly EventOccurrence[]): EventLookSpan[] {
  return occurrences.filter((occurrence) => occurrence.kindId === EDITOR_KIND.flash).map((occurrence) => ({ startMs: occurrence.atSeconds * MS_PER_SECOND, endMs: occurrence.atSeconds * MS_PER_SECOND + FLASH_MS, look: FLASH_LOOK }));
}

export type ListedFilm = Edit;

const derived = new WeakMap<Edit, { readonly beats: readonly number[]; readonly film: ListedFilm }>();

export function filmWithEvents(edit: Edit, beatsMs: readonly number[] = NO_BEATS): ListedFilm {
  const rows = edit.eventList;
  if (!rows || rows.length === 0) return edit;
  const known = derived.get(edit);
  if (known && known.beats === beatsMs) return known.film;
  const lengthMs = filmLengthMs(edit);
  const occurrences = expandedEvents(rows, { fps: EVENT_LIST_FPS, endSeconds: lengthMs / MS_PER_SECOND, beats: beatsMs.map((ms) => ms / MS_PER_SECOND) });
  const next = nextTimesByRow(occurrences);
  const items: TextPiece[] = [];
  for (const occurrence of occurrences) {
    const roomMs = lengthMs - occurrence.atSeconds * MS_PER_SECOND;
    const piece = roomMs > 0 ? pieceOf(occurrence, Math.min(roomMs, shownMs(occurrence, next.get(occurrence) ?? Number.POSITIVE_INFINITY))) : null;
    if (piece) items.push(piece);
  }
  const track: TextTrack = { id: EVENT_TEXT_TRACK_ID, items };
  const film: ListedFilm = { ...edit, textTracks: items.length > 0 ? [...edit.textTracks, track] : edit.textTracks, eventLooks: { looks: lookSpans(occurrences, lengthMs), flashes: flashSpans(occurrences) } };
  derived.set(edit, { beats: beatsMs, film });
  return film;
}

export function eventChangeTimesMs(film: ListedFilm): number[] {
  const looks = film.eventLooks;
  if (!looks) return [];
  const texts = film.textTracks.find((track) => track.id === EVENT_TEXT_TRACK_ID)?.items ?? [];
  return [...looks.looks, ...looks.flashes, ...texts.map((piece) => ({ startMs: piece.startMs, endMs: piece.startMs + piece.lengthMs }))].flatMap((span) => [span.startMs, span.endMs]);
}
