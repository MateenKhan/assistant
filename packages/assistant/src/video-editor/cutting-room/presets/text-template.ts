import { placeText } from '../model/text-items';
import { TEXT_MIN_MS, type TextPiece, textEndMs } from '../model/text-piece';
import type { Edit } from '../model/timeline';
import { addTextTrack } from '../model/tracks';
import { type OverlayFields, readOverlay } from '../overlays/overlay-fields';
import { clampPlacement, NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { readTextItem, writeTextItem } from '../text/saved-form';

export const TEMPLATE_MOST_TEXTS = 40;

export type SavedContent = Readonly<Record<string, unknown>>;

export type TemplateEntry = {
  readonly content: SavedContent;
  readonly placement: Placement;
  readonly offsetMs: number;
  readonly lengthMs: number;
  readonly lane: number;
  readonly overlay?: OverlayFields;
};

export type TextTemplateBody = { readonly entries: readonly TemplateEntry[] };

export type LanedPiece = { readonly piece: TextPiece; readonly lane: number };

export type AppliedTemplate = { readonly film: Edit; readonly firstId: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function byLaneThenStart(one: TemplateEntry, other: TemplateEntry): number {
  return one.lane - other.lane || one.offsetMs - other.offsetMs;
}

export function lanedPiecesAt(film: Edit, ms: number): LanedPiece[] {
  return film.textTracks.flatMap((track, lane) =>
    track.items.filter((piece) => piece.startMs <= ms && ms < textEndMs(piece)).map((piece) => ({ piece, lane })),
  );
}

export function lanedPiece(film: Edit, pieceId: string): LanedPiece[] {
  return film.textTracks.flatMap((track, lane) => track.items.filter((piece) => piece.id === pieceId).map((piece) => ({ piece, lane })));
}

export function makeTextTemplate(pieces: readonly LanedPiece[]): TextTemplateBody | null {
  if (pieces.length === 0) return null;
  const earliestMs = Math.min(...pieces.map((each) => each.piece.startMs));
  const lanes = [...new Set(pieces.map((each) => each.lane))].sort((one, other) => one - other);
  const laneRank = new Map(lanes.map((lane, rank) => [lane, rank]));
  const entries = pieces.map(
    ({ piece, lane }): TemplateEntry => ({
      content: Object.fromEntries(Object.entries(writeTextItem(piece.content))),
      placement: { ...piece.placement },
      offsetMs: piece.startMs - earliestMs,
      lengthMs: piece.lengthMs,
      lane: laneRank.get(lane) ?? 0,
      ...(piece.overlay ? { overlay: { ...piece.overlay } } : {}),
    }),
  );
  return { entries: [...entries].sort(byLaneThenStart) };
}

function readPlacement(saved: unknown): Placement | null {
  if (!isRecord(saved)) return null;
  const { scalePercent, x, y, rotationDegrees } = saved;
  if (!finite(scalePercent) || !finite(x) || !finite(y) || !finite(rotationDegrees)) return null;
  return clampPlacement({ ...NEUTRAL_PLACEMENT, scalePercent, x, y, rotationDegrees });
}

function readEntry(saved: unknown): TemplateEntry | null {
  if (!isRecord(saved) || !isRecord(saved.content)) return null;
  const placement = readPlacement(saved.placement);
  const { offsetMs, lengthMs, lane } = saved;
  if (
    !placement ||
    !finite(offsetMs) ||
    offsetMs < 0 ||
    !finite(lengthMs) ||
    lengthMs <= 0 ||
    !Number.isInteger(lane) ||
    (lane as number) < 0
  )
    return null;
  const overlay = saved.overlay === undefined ? null : readOverlay(saved.overlay);
  return {
    content: saved.content,
    placement,
    offsetMs,
    lengthMs: Math.max(TEXT_MIN_MS, lengthMs),
    lane: lane as number,
    ...(overlay ? { overlay } : {}),
  };
}

export function readTextTemplateBody(saved: unknown): TextTemplateBody | null {
  if (!isRecord(saved) || !Array.isArray(saved.entries)) return null;
  const entries = saved.entries.slice(0, TEMPLATE_MOST_TEXTS).flatMap((each) => {
    const entry = readEntry(each);
    return entry ? [entry] : [];
  });
  if (entries.length === 0) return null;
  const earliestMs = Math.min(...entries.map((entry) => entry.offsetMs));
  return { entries: entries.map((entry) => ({ ...entry, offsetMs: entry.offsetMs - earliestMs })).sort(byLaneThenStart) };
}

function landFrom(film: Edit, piece: TextPiece, lowestTrack: number, newId: () => string): { readonly film: Edit; readonly track: number } {
  for (let track = lowestTrack; track < film.textTracks.length; track += 1) {
    const next = placeText(film, film.textTracks[track].id, piece);
    if (next !== film) return { film: next, track };
  }
  const trackId = newId();
  return { film: placeText(addTextTrack(film, trackId), trackId, piece), track: film.textTracks.length };
}

export function applyTextTemplate(film: Edit, body: TextTemplateBody, atMs: number, newId: () => string): AppliedTemplate | null {
  const startMs = Math.max(0, atMs);
  let next = film;
  let firstId: string | null = null;
  let lowestTrack = 0;
  let laneTop = -1;
  let lane = -1;
  for (const entry of [...body.entries].sort(byLaneThenStart)) {
    if (entry.lane !== lane) {
      lowestTrack = laneTop + 1;
      lane = entry.lane;
    }
    const piece: TextPiece = {
      id: newId(),
      startMs: startMs + entry.offsetMs,
      lengthMs: entry.lengthMs,
      content: readTextItem(entry.content),
      placement: entry.placement,
      ...(entry.overlay ? { overlay: entry.overlay } : {}),
    };
    const landed = landFrom(next, piece, lowestTrack, newId);
    if (landed.film === next) continue;
    next = landed.film;
    laneTop = Math.max(laneTop, landed.track);
    if (firstId === null && entry.offsetMs === 0) firstId = piece.id;
  }
  return firstId === null ? null : { film: next, firstId };
}
