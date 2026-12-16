import { type TextPiece, type TextTrack, textKit } from '../host-port';
import { entranceIds, joinedEntrances } from './entrance-list';
import { LOOP_PERIOD_DEFAULT_MS, LOOP_PERIOD_MAX_MS, LOOP_PERIOD_MIN_MS } from './loops';

type Saved = Record<string, unknown>;

function isRecord(value: unknown): value is Saved {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function loopMsOf(saved: unknown): number {
  if (typeof saved !== 'number' || !Number.isFinite(saved)) return LOOP_PERIOD_DEFAULT_MS;
  return Math.min(LOOP_PERIOD_MAX_MS, Math.max(LOOP_PERIOD_MIN_MS, saved));
}

function shadowPiece(piece: unknown, parted: Map<string, number>): unknown {
  if (!isRecord(piece) || typeof piece.id !== 'string' || !isRecord(piece.content)) return piece;
  const motion = piece.content.motion;
  if (!isRecord(motion) || typeof motion.exit !== 'string') return piece;
  parted.set(piece.id, loopMsOf(motion.loopMs));
  const shadow = {
    ...motion,
    entrance: motion.exit,
    durationMs: motion.exitMs ?? motion.durationMs,
    intensityPercent: motion.loopPercent ?? motion.intensityPercent,
  };
  return { ...piece, content: { ...piece.content, motion: shadow } };
}

function shadowTrack(track: unknown, parted: Map<string, number>): unknown {
  if (!isRecord(track) || !Array.isArray(track.items)) return track;
  return { ...track, items: track.items.map((piece) => shadowPiece(piece, parted)) };
}

function withParts(piece: TextPiece, shadowById: ReadonlyMap<string, TextPiece>, parted: ReadonlyMap<string, number>): TextPiece {
  const motion = piece.content.motion;
  const shadow = shadowById.get(piece.id)?.content.motion;
  if (!motion || !shadow) return piece;
  const parts = {
    ...motion,
    when: 'in' as const,
    exit: shadow.entrance,
    exitMs: shadow.durationMs,
    loopPercent: shadow.intensityPercent,
    loopMs: parted.get(piece.id) ?? LOOP_PERIOD_DEFAULT_MS,
  };
  return { ...piece, content: { ...piece.content, motion: parts } };
}

function withListedEntrances(piece: TextPiece): TextPiece {
  const motion = piece.content.motion;
  if (!motion) return piece;
  const entrance = joinedEntrances(entranceIds(motion.entrance));
  const exit = motion.exit === undefined ? undefined : joinedEntrances(entranceIds(motion.exit));
  if (entrance === motion.entrance && exit === motion.exit) return piece;
  const listed = exit === undefined ? { ...motion, entrance } : { ...motion, entrance, exit };
  return { ...piece, content: { ...piece.content, motion: listed } };
}

function listedTracks(tracks: readonly TextTrack[]): TextTrack[] {
  return tracks.map((track) => ({ ...track, items: track.items.map(withListedEntrances) }));
}

export function restoredTextTracks(saved: unknown): TextTrack[] {
  const kit = textKit();
  const restored = kit.restoredTextTracks(saved);
  if (!Array.isArray(saved)) return listedTracks(restored);
  const parted = new Map<string, number>();
  const shadowSaved = saved.map((track) => shadowTrack(track, parted));
  if (parted.size === 0) return listedTracks(restored);
  const shadowById = new Map<string, TextPiece>();
  for (const track of kit.restoredTextTracks(shadowSaved))
    for (const piece of track.items) if (parted.has(piece.id)) shadowById.set(piece.id, piece);
  return listedTracks(restored.map((track) => ({ ...track, items: track.items.map((piece) => withParts(piece, shadowById, parted)) })));
}
