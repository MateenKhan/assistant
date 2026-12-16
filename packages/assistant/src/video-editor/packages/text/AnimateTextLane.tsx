import { type PointerEvent, useMemo, useRef } from 'react';
import { type ClipGap, ClipGaps, shiftedLeft } from '../timeline';
import { type Edge, type Film, type TextPiece, textHost, textKit } from './host-port';
import { showToolsFor } from './show-text-tools';
import text from './text.module.css';
import { applyTextFilm, currentTextFilm, selectText, useAnimateText } from './text-store';

const MS_PER_SECOND = 1000;
const FIRST_LINE = /[^\n]*/;

type Drag = {
  readonly edge: Edge;
  readonly x: number;
  readonly film: Film;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly targets: readonly number[];
};

function snapped(drag: Drag, deltaMs: number): number {
  const tracks = textHost().tracks;
  const found = tracks.snapped(drag.targets, drag.startMs, drag.lengthMs, deltaMs, drag.edge);
  tracks.showGuide(found.guideMs);
  return found.deltaMs;
}

export type TextLaneKind = 'text' | 'overlay';

function belongs(kind: TextLaneKind, piece: TextPiece): boolean {
  return (kind === 'overlay') === textKit().isOverlay(piece);
}

function blockName(piece: TextPiece): string {
  const overlay = textKit().overlayName(piece);
  const words = FIRST_LINE.exec(piece.content.words)?.[0] ?? '';
  if (overlay) return words === '' ? overlay : `${overlay}: ${words}`;
  return textKit().isCaption(piece.content) ? `Caption: ${words}` : words;
}

function trimmed(drag: Drag, pieceId: string, deltaMs: number): Film {
  return textKit().trimText(drag.film, pieceId, drag.edge, deltaMs);
}

function TextBlock({
  piece,
  kind,
  pixelsPerSecond,
  picked,
}: Readonly<{
  piece: TextPiece;
  kind: TextLaneKind;
  pixelsPerSecond: number;
  picked: boolean;
}>): JSX.Element {
  const styles = textHost().laneClasses;
  const drag = useRef<Drag | null>(null);
  const pick = (event: PointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    selectText(piece.id);
    textHost().clearClipPick();
    showToolsFor(piece, 'on-release');
  };
  const begin = (edge: Edge) => (event: PointerEvent<HTMLElement>) => {
    pick(event);
    drag.current = {
      edge,
      x: event.clientX,
      film: currentTextFilm(),
      startMs: piece.startMs,
      lengthMs: piece.lengthMs,
      targets: textHost().tracks.snapTargets(piece.id),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLElement>): void => {
    const now = drag.current;
    if (!now) return;
    const next = trimmed(now, piece.id, snapped(now, ((event.clientX - now.x) / pixelsPerSecond) * MS_PER_SECOND));
    if (next !== now.film) applyTextFilm(next);
  };
  const end = (): void => {
    if (drag.current) textHost().tracks.showGuide(null);
    drag.current = null;
  };
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  const edge = (side: Edge) => (
    <span
      className={`${text.edge} ${side === 'start' ? text.edgeStart : text.edgeEnd}`}
      data-edge={side}
      data-testid={`animate-${kind}-clip-${piece.id}-${side}`}
      onPointerDown={begin(side)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
  return (
    <div
      className={`${styles.block} ${kind === 'overlay' ? text.overlayBlock : text.textBlock}`}
      data-lane={kind}
      data-testid={`animate-${kind}-clip-${piece.id}`}
      data-start-ms={String(Math.round(piece.startMs))}
      data-length-ms={String(Math.round(piece.lengthMs))}
      data-picked={picked ? 'true' : 'false'}
      style={{ left: toPx(piece.startMs), width: toPx(piece.lengthMs) }}
      onPointerDown={pick}
    >
      <span className={styles.blockText}>
        <span className={styles.blockTitle}>{blockName(piece)}</span>
      </span>
      {edge('start')}
      {edge('end')}
    </div>
  );
}

function closeTextGap(ids: ReadonlySet<string>, gap: ClipGap): void {
  useAnimateText.setState((state) => ({
    textTracks: state.textTracks.map((track) => ({
      ...track,
      items: track.items.map((piece) => (ids.has(piece.id) ? { ...piece, startMs: shiftedLeft(piece.startMs, gap) } : piece)),
    })),
  }));
}

function TextLaneOf({ kind, pixelsPerSecond }: Readonly<{ kind: TextLaneKind; pixelsPerSecond: number }>): JSX.Element {
  const styles = textHost().laneClasses;
  const textTracks = useAnimateText((state) => state.textTracks);
  const selectedId = useAnimateText((state) => state.selectedId);
  const inTrack = textHost().tracks.useInTrack(kind);
  const pieces = useMemo(
    () => textTracks.flatMap((track) => track.items.filter((piece) => belongs(kind, piece) && inTrack(piece.id))),
    [textTracks, kind, inTrack],
  );
  return (
    <div className={styles.track} data-testid={`animate-lane-${kind}`} data-clips={String(pieces.length)}>
      {pieces.map((piece) => (
        <TextBlock key={piece.id} piece={piece} kind={kind} pixelsPerSecond={pixelsPerSecond} picked={piece.id === selectedId} />
      ))}
      <ClipGaps
        spans={pieces.map((piece) => ({
          startMs: piece.startMs,
          endMs: piece.startMs + piece.lengthMs,
        }))}
        pixelsPerSecond={pixelsPerSecond}
        testId={`animate-${kind}`}
        onClose={(gap) => closeTextGap(new Set(pieces.map((piece) => piece.id)), gap)}
      />
    </div>
  );
}

export function AnimateTextLane({ pixelsPerSecond }: Readonly<{ pixelsPerSecond: number }>): JSX.Element {
  return <TextLaneOf kind="text" pixelsPerSecond={pixelsPerSecond} />;
}

export function AnimateOverlayLane({ pixelsPerSecond }: Readonly<{ pixelsPerSecond: number }>): JSX.Element {
  return <TextLaneOf kind="overlay" pixelsPerSecond={pixelsPerSecond} />;
}
