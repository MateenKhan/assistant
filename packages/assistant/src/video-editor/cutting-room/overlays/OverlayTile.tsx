import { useLayoutEffect, useRef } from 'react';
import { addSamplePainter } from '../sheets/sample-loop';
import styles from '../sheets/sheets-view.module.css';
import { withLeastText, type OverlayPaint } from './overlay-paint';
import type { OverlayRow } from './overlay-rows';

const SAMPLE_WIDTH_PX = 100;
const SAMPLE_HEIGHT_PX = 56;
const SAMPLE_SIDE_PX = 12;
const SAMPLE_EDGE_PX = 8;
const SAMPLE_TEXT_PX = 11;
const HALF = 0.5;
const SAMPLE_CYCLE_MS = 2400;
const SAMPLE_STILL_SHARE = 0.95;

type Props = { readonly row: OverlayRow; readonly paint: OverlayPaint; readonly testId: string; readonly chosen: boolean; readonly onChoose: () => void };

export function OverlayTile({ row, paint, testId, chosen, onChoose }: Readonly<Props>): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return undefined;
    const scale = Math.min((SAMPLE_WIDTH_PX - 2 * SAMPLE_SIDE_PX) / row.box.width, (SAMPLE_HEIGHT_PX - 2 * SAMPLE_EDGE_PX) / row.box.height);
    const left = (SAMPLE_WIDTH_PX - row.box.width * scale) * HALF;
    const top = (SAMPLE_HEIGHT_PX - row.box.height * scale) * HALF;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(SAMPLE_WIDTH_PX * ratio);
    canvas.height = Math.ceil(SAMPLE_HEIGHT_PX * ratio);
    canvas.style.width = `${SAMPLE_WIDTH_PX}px`;
    return addSamplePainter((elapsedMs) => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(scale * ratio, 0, 0, scale * ratio, left * ratio, top * ratio);
      withLeastText(SAMPLE_TEXT_PX / scale, () => row.draw(context, row.box, (elapsedMs % SAMPLE_CYCLE_MS) / SAMPLE_CYCLE_MS, paint));
    }, SAMPLE_CYCLE_MS * SAMPLE_STILL_SHARE);
  }, [row, paint]);
  return (
    <button type="button" className={styles.tile} aria-pressed={chosen} data-testid={testId} onClick={onChoose}>
      <canvas ref={canvasRef} className={styles.sample} aria-hidden="true" />
      <span className={styles.tileName}>{row.name}</span>
    </button>
  );
}
