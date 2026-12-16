import { type Placement, type TextItem, type TextMotion, type TextPiece, type TextTrack, textKit } from '../host-port';
import { hasEntrance } from './entrance-list';
import { isLoop, loopPoseAt } from './loops';
import { isInParts, legacyMotion, type MotionParts, motionPartsOf } from './motion-parts';
import { TYPEWRITER_ID } from './typewriter';

const BODY_SUFFIX = ':body';
const IN_SUFFIX = ':in';
const LOOP_SUFFIX = ':loop';
const OUT_SUFFIX = ':out';
const SLICE_MS = 16;
const SETTLED_LEAD_MS = 1000;
const HALF = 0.5;
const HALF_TURN_DEGREES = 180;
const FULL_TURN_DEGREES = 360;

type Span = { readonly startMs: number; readonly lengthMs: number };
type Times = { readonly delayMs: number; readonly inEndMs: number; readonly outStartMs: number };

function timesOf(piece: TextPiece, motion: TextMotion, wantedInMs: number, wantedOutMs: number): Times {
  const delayMs = wantedInMs > 0 ? Math.min(motion.delayMs, piece.lengthMs) : 0;
  const roomMs = piece.lengthMs - delayMs;
  const wantedMs = wantedInMs + wantedOutMs;
  const fit = wantedMs > roomMs ? roomMs / wantedMs : 1;
  const inEndMs = wantedInMs > 0 ? Math.round(delayMs + wantedInMs * fit) : 0;
  const outStartMs = Math.max(inEndMs, Math.round(piece.lengthMs - wantedOutMs * fit));
  return { delayMs, inEndMs, outStartMs };
}

function withContent(piece: TextPiece, motion: TextMotion | null): TextItem {
  const { motion: _whole, ...plain } = piece.content;
  return motion ? { ...plain, motion } : plain;
}

function part(piece: TextPiece, suffix: string, span: Span, content: TextItem, placement = piece.placement): TextPiece {
  return { ...piece, id: `${piece.id}${suffix}`, startMs: piece.startMs + span.startMs, lengthMs: span.lengthMs, content, placement };
}

function wholePiece(piece: TextPiece, motion: TextMotion, parts: MotionParts): TextPiece {
  const none = textKit().noEntrance;
  const enters = parts.inId !== none;
  const exits = parts.outId !== none;
  const whole = legacyMotion(motion, {
    entrance: enters ? parts.inId : parts.outId,
    durationMs: enters ? parts.inMs : parts.outMs,
    when: enters && exits ? 'both' : exits ? 'out' : 'in',
  });
  return { ...piece, content: withContent(piece, whole) };
}

function settledMotion(motion: TextMotion): TextMotion | null {
  const kit = textKit();
  const any = kit.entrances[0]?.id;
  if (any === undefined) return null;
  return legacyMotion(motion, { entrance: any, when: 'in', addOn: kit.noAddOn, durationMs: 1, delayMs: -SETTLED_LEAD_MS, repeat: false });
}

function posed(placement: Placement, scale: number, turnDegrees: number, x: number, y: number): Placement {
  const turned = placement.rotationDegrees + turnDegrees;
  const wrapped = turned - FULL_TURN_DEGREES * Math.floor((turned + HALF_TURN_DEGREES) / FULL_TURN_DEGREES);
  return { scalePercent: placement.scalePercent * scale, x: placement.x + x, y: placement.y + y, rotationDegrees: wrapped };
}

function loopPieces(piece: TextPiece, span: Span, content: TextItem, parts: MotionParts): TextPiece[] {
  if (!isLoop(parts.loopId)) return [part(piece, LOOP_SUFFIX, span, content)];
  const pieces: TextPiece[] = [];
  for (let atMs = 0; atMs < span.lengthMs; atMs += SLICE_MS) {
    const lengthMs = Math.min(SLICE_MS, span.lengthMs - atMs);
    const pose = loopPoseAt(parts.loopId, atMs + lengthMs * HALF, parts.loopMs, parts.loopPercent);
    if (!pose.shown) continue;
    const placement = posed(piece.placement, pose.scale, pose.turnDegrees, pose.x, pose.y);
    pieces.push(part(piece, `${LOOP_SUFFIX}${atMs}`, { startMs: span.startMs + atMs, lengthMs }, content, placement));
  }
  return pieces;
}

function untypedPieces(piece: TextPiece, span: Span, motion: TextMotion, outId: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  const typing = { entrance: outId, when: 'in' as const, addOn: textKit().noAddOn, durationMs: span.lengthMs, repeat: false };
  for (let atMs = 0; atMs < span.lengthMs; atMs += SLICE_MS) {
    const lengthMs = Math.min(SLICE_MS, span.lengthMs - atMs);
    const typedMs = span.lengthMs - atMs - lengthMs;
    const content = withContent(piece, legacyMotion(motion, { ...typing, delayMs: -typedMs }));
    pieces.push(part(piece, `${OUT_SUFFIX}${atMs}`, { startMs: span.startMs + atMs, lengthMs }, content));
  }
  return pieces;
}

function unlit(content: TextItem): TextItem {
  return content.caption ? { ...content, caption: { ...content.caption, highlight: content.colour } } : content;
}

function outPieces(piece: TextPiece, span: Span, motion: TextMotion, parts: MotionParts): TextPiece[] {
  if (span.lengthMs <= 0) return [];
  if (hasEntrance(parts.outId, TYPEWRITER_ID)) return untypedPieces(piece, span, motion, parts.outId);
  const kit = textKit();
  const leaving = legacyMotion(motion, {
    entrance: parts.outId,
    when: 'out',
    unit: motion.unit === 'spoken' ? 'word' : motion.unit,
    addOn: kit.noAddOn,
    durationMs: span.lengthMs,
    delayMs: 0,
    repeat: false,
  });
  const content = withContent(piece, leaving);
  return [part(piece, OUT_SUFFIX, span, unlit(content))];
}

function partPieces(piece: TextPiece, motion: TextMotion, parts: MotionParts): readonly TextPiece[] {
  const kit = textKit();
  const wantedInMs = parts.inId === kit.noEntrance ? 0 : parts.inMs;
  const wantedOutMs = parts.outId === kit.noEntrance ? 0 : parts.outMs;
  const { delayMs, inEndMs, outStartMs } = timesOf(piece, motion, wantedInMs, wantedOutMs);
  const pieces: TextPiece[] = [];
  if (inEndMs > delayMs) {
    const entering = legacyMotion(motion, {
      entrance: parts.inId,
      when: 'in',
      addOn: kit.noAddOn,
      durationMs: inEndMs - delayMs,
      delayMs,
      repeat: false,
    });
    pieces.push(part(piece, IN_SUFFIX, { startMs: 0, lengthMs: inEndMs }, withContent(piece, entering)));
  }
  if (outStartMs > inEndMs) {
    const span = { startMs: inEndMs, lengthMs: outStartMs - inEndMs };
    pieces.push(...loopPieces(piece, span, withContent(piece, settledMotion(motion)), parts));
  }
  pieces.push(...outPieces(piece, { startMs: outStartMs, lengthMs: piece.lengthMs - outStartMs }, motion, parts));
  return pieces;
}

function captionPieces(piece: TextPiece, motion: TextMotion, parts: MotionParts): readonly TextPiece[] {
  const kit = textKit();
  if (parts.outId === kit.noEntrance) return [wholePiece(piece, motion, parts)];
  const wantedInMs = motion.unit === 'spoken' || parts.inId === kit.noEntrance ? 0 : parts.inMs;
  const { delayMs, inEndMs, outStartMs } = timesOf(piece, motion, wantedInMs, parts.outMs);
  const body = legacyMotion(motion, { entrance: parts.inId, when: 'in', durationMs: parts.inMs });
  if (motion.unit !== 'spoken' && !hasEntrance(parts.outId, TYPEWRITER_ID)) {
    const entering = legacyMotion(motion, {
      entrance: parts.inId,
      when: 'in',
      addOn: kit.noAddOn,
      durationMs: inEndMs - delayMs,
      delayMs,
    });
    const leaving = legacyMotion(motion, {
      entrance: parts.outId,
      when: 'out',
      durationMs: piece.lengthMs - outStartMs,
      delayMs: 0,
      intensityPercent: parts.loopPercent,
    });
    return [
      ...(inEndMs > delayMs ? [part(piece, IN_SUFFIX, { startMs: 0, lengthMs: inEndMs }, unlit(withContent(piece, entering)))] : []),
      part(piece, BODY_SUFFIX, { startMs: inEndMs, lengthMs: piece.lengthMs - inEndMs }, withContent(piece, leaving)),
    ];
  }
  return [
    ...(outStartMs > 0 ? [part(piece, BODY_SUFFIX, { startMs: 0, lengthMs: outStartMs }, withContent(piece, body))] : []),
    ...outPieces(piece, { startMs: outStartMs, lengthMs: piece.lengthMs - outStartMs }, motion, parts),
  ];
}

function drawnPiecesOf(piece: TextPiece): readonly TextPiece[] {
  const motion = piece.content.motion;
  if (!motion || !isInParts(motion)) return [piece];
  const kit = textKit();
  const parts = motionPartsOf(motion);
  if (motion.repeat || kit.isOverlay(piece)) return [wholePiece(piece, motion, parts)];
  if (motion.unit === 'spoken' || kit.isCaption(piece.content)) return captionPieces(piece, motion, parts);
  return partPieces(piece, motion, parts);
}

const piecesKnown = new WeakMap<TextPiece, readonly TextPiece[]>();
const tracksKnown = new WeakMap<readonly TextTrack[], readonly TextTrack[]>();

export function drawnPieces(piece: TextPiece): readonly TextPiece[] {
  let known = piecesKnown.get(piece);
  if (!known) {
    known = drawnPiecesOf(piece);
    piecesKnown.set(piece, known);
  }
  return known;
}

export function drawnTracks(textTracks: readonly TextTrack[]): readonly TextTrack[] {
  let known = tracksKnown.get(textTracks);
  if (!known) {
    known = textTracks.map((track) => ({ id: track.id, items: track.items.flatMap(drawnPieces) }));
    tracksKnown.set(textTracks, known);
  }
  return known;
}
