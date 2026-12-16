import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { seekAnimate, useAnimate } from '../animate-store';
import styles from './equaliser-screen.module.css';
import { type PieceSpan, pieceId, pieceSpan, type SoundPiece } from './selected-piece';

function PieceBars({ piece, widthPx }: Readonly<{ piece: SoundPiece; widthPx: number }>): JSX.Element | null {
  const Bars = piece.kind.features.bars;
  return Bars ? <Bars id={pieceId(piece)} widthPx={widthPx} /> : null;
}

function shareOf(span: PieceSpan, playMs: number): number {
  return span.lengthMs > 0 ? Math.min(1, Math.max(0, (playMs - span.startMs) / span.lengthMs)) : 0;
}

function useWidth(element: HTMLElement | null): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!element) return undefined;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

function usePlayLine(line: HTMLElement | null, span: PieceSpan, widthPx: number): void {
  const { startMs, lengthMs } = span;
  useEffect(() => {
    if (!line) return undefined;
    const place = (playMs: number): void => {
      line.style.transform = `translateX(${shareOf({ startMs, lengthMs }, playMs) * widthPx}px)`;
    };
    place(useAnimate.getState().playMs);
    return useAnimate.subscribe((state, before) => {
      if (state.playMs !== before.playMs) place(state.playMs);
    });
  }, [line, startMs, lengthMs, widthPx]);
}

export function EqualiserStrip({ piece }: Readonly<{ piece: SoundPiece }>): JSX.Element {
  const [strip, setStrip] = useState<HTMLDivElement | null>(null);
  const [line, setLine] = useState<HTMLSpanElement | null>(null);
  const scrubbing = useRef(false);
  const span = pieceSpan(piece);
  const widthPx = useWidth(strip);
  usePlayLine(line, span, widthPx);
  const seekTo = (event: PointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = box.width > 0 ? Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) : 0;
    seekAnimate(span.startMs + share * span.lengthMs);
  };
  return (
    <div
      ref={setStrip}
      className={styles.strip}
      data-testid="animate-equaliser-strip"
      data-piece={pieceId(piece)}
      data-kind={piece.kind}
      role="slider"
      aria-label="Play line in the picked sound"
      aria-valuemin={0}
      aria-valuemax={Math.round(span.lengthMs)}
      aria-valuenow={Math.round(shareOf(span, useAnimate.getState().playMs) * span.lengthMs)}
      tabIndex={0}
      onPointerDown={(event) => {
        scrubbing.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        seekTo(event);
      }}
      onPointerMove={(event) => {
        if (scrubbing.current) seekTo(event);
      }}
      onPointerUp={() => {
        scrubbing.current = false;
      }}
      onPointerCancel={() => {
        scrubbing.current = false;
      }}
    >
      {widthPx > 0 && <PieceBars piece={piece} widthPx={widthPx} />}
      <span ref={setLine} className={styles.playLine} data-testid="animate-equaliser-strip-line" aria-hidden="true" />
    </div>
  );
}
