import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { FilmstripSource } from '../lanes/window-math';
import { framesFor, requestFrames, subscribeFrames } from './filmstrip-cache';
import { tilesFor } from './frame-times';
import styles from './piece-filmstrip.module.css';

const MOST_CANVAS_PX = 4096;
const SEAM_PX = 1;
const SEAM_TOKEN = '--filmstrip-seam';

type PieceFilmstripProps = { readonly pieceId: string; readonly source: FilmstripSource; readonly widthPx: number; readonly pxPerSecond: number };

export function PieceFilmstrip({ pieceId, source, widthPx, pxPerSecond }: PieceFilmstripProps): JSX.Element | null {
  const { mediaId, url, inMs, rate } = source;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => requestFrames(mediaId, url), [mediaId, url]);
  const subscribe = useCallback((listener: () => void) => subscribeFrames(mediaId, listener), [mediaId]);
  const read = useCallback(() => framesFor(mediaId), [mediaId]);
  const frames = useSyncExternalStore(subscribe, read, read);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !frames) return;
    const height = canvas.clientHeight;
    if (height <= 0) return;
    const scale = Math.min(1, MOST_CANVAS_PX / Math.max(1, widthPx));
    canvas.width = Math.max(1, Math.round(widthPx * scale));
    canvas.height = Math.round(height);
    const tileWidth = (frames.frameWidthPx * height) / frames.frameHeightPx;
    context.fillStyle = getComputedStyle(canvas).getPropertyValue(SEAM_TOKEN);
    for (const tile of tilesFor(widthPx, tileWidth, inMs, rate, pxPerSecond, frames.durationMs)) {
      if (tile.frame < 0) continue;
      context.drawImage(frames.sprite, tile.frame * frames.frameWidthPx, 0, frames.frameWidthPx, frames.frameHeightPx, tile.leftPx * scale, 0, tileWidth * scale, height);
      context.fillRect(tile.leftPx * scale, 0, SEAM_PX, height);
    }
  }, [frames, widthPx, inMs, rate, pxPerSecond]);

  if (!frames) return null;
  return <canvas ref={canvasRef} className={styles.strip} data-testid={`lanes-filmstrip-${pieceId}`} aria-hidden="true" />;
}
