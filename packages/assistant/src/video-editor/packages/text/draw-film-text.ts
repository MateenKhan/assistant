import { type Drawing, type Film, type Size, type TextItem, type TextPiece, type TextTrack, textKit } from './host-port';
import { drawnTracks } from './motion/drawn-pieces';

type Context = CanvasRenderingContext2D;

type Measured = {
  readonly width: number;
  readonly height: number;
  readonly ready: boolean;
  readonly drawing: Drawing;
};

const FLASH_ALPHA = 0.85;
const FLASH_FILL = '#ffffff';

const measured = new WeakMap<TextItem, Measured>();

function drawingOf(context: Context, piece: TextPiece, frame: Size): Drawing {
  const kit = textKit();
  const ready = kit.isFontReady(piece.content.fontId);
  const known = measured.get(piece.content);
  if (known && known.width === frame.width && known.height === frame.height && known.ready === ready) return known.drawing;
  const drawing = kit.prepareDrawing(context, piece.content, kit.baseSizePx(frame.height), frame.width);
  measured.set(piece.content, {
    width: frame.width,
    height: frame.height,
    ready,
    drawing,
  });
  return drawing;
}

function drawPiece(context: Context, piece: TextPiece, frame: Size, localMs: number): void {
  const kit = textKit();
  const overlay = kit.overlayJob(piece);
  if (overlay) {
    kit.drawOverlayAt(context, overlay, kit.placementMatrix(piece.placement, overlay.box, frame), localMs, piece.lengthMs);
    return;
  }
  const drawing = drawingOf(context, piece, frame);
  const size = { width: drawing.layout.width, height: drawing.layout.height };
  if (size.width <= 0 || size.height <= 0) return;
  kit.drawTextAt(
    context,
    drawing,
    kit.placementMatrix(piece.placement, size, frame),
    localMs,
    piece.lengthMs,
    kit.highlightAt(piece, localMs),
  );
}

export function piecesAt(textTracks: readonly TextTrack[], ms: number): { readonly piece: TextPiece; readonly localMs: number }[] {
  const shown: { readonly piece: TextPiece; readonly localMs: number }[] = [];
  for (const track of textTracks) {
    for (const piece of track.items) {
      const localMs = ms - piece.startMs;
      if (localMs >= 0 && localMs < piece.lengthMs) shown.push({ piece, localMs });
    }
  }
  return shown;
}

export type PlacedText = {
  readonly id: string;
  readonly placement: TextPiece['placement'];
  readonly size: Size;
};

export function laidOutSize(context: Context, piece: TextPiece, frame: Size): Size {
  const overlay = textKit().overlayJob(piece);
  if (overlay) return overlay.box;
  const { layout } = drawingOf(context, piece, frame);
  return { width: layout.width, height: layout.height };
}

export function placedTextsAt(context: Context, film: Film, ms: number, frame: Size): PlacedText[] {
  const placed: PlacedText[] = [];
  for (const { piece } of piecesAt(drawnTracks(film.textTracks), ms)) {
    const size = laidOutSize(context, piece, frame);
    if (size.width > 0 && size.height > 0) placed.push({ id: piece.id, placement: piece.placement, size });
  }
  return placed;
}

export function drawFilmText(context: Context, film: Film, ms: number, frame: Size): number {
  context.clearRect(0, 0, frame.width, frame.height);
  const shown = piecesAt(drawnTracks(film.textTracks), ms);
  for (const { piece, localMs } of shown) drawPiece(context, piece, frame, localMs);
  const flashing = film.eventLooks?.flashes.some((span) => ms >= span.startMs && ms < span.endMs) ?? false;
  if (flashing) {
    context.globalAlpha = FLASH_ALPHA;
    context.fillStyle = FLASH_FILL;
    context.fillRect(0, 0, frame.width, frame.height);
    context.globalAlpha = 1;
  }
  return shown.length;
}
