import { useLayoutEffect, useRef } from 'react';
import { drawTextAt, prepareTextDrawing } from '../text/draw';
import { FIRST_FONT, fontRow } from '../text/font-catalogue';
import type { TextItem } from '../text/text-item';
import { addSamplePainter } from './sample-loop';
import styles from './sheets-view.module.css';

const SAMPLE_BASE_SIZE_PX = 14;
const ROOM_PER_BASE_SIZE = 1;
const BOTH_SIDES = 2;
const REST_MS = 700;

type Props = { readonly item: TextItem; readonly name: string; readonly testId: string; readonly chosen: boolean; readonly onChoose: () => void };

export function MotionTile({ item, name, testId, chosen, onChoose }: Readonly<Props>): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return undefined;
    const drawing = prepareTextDrawing(context, item, fontRow(item.fontId) ?? FIRST_FONT, SAMPLE_BASE_SIZE_PX);
    const room = SAMPLE_BASE_SIZE_PX * ROOM_PER_BASE_SIZE;
    const width = drawing.layout.width + BOTH_SIDES * room;
    const height = drawing.layout.height + BOTH_SIDES * room;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = `${width}px`;
    const matrix = { a: ratio, b: 0, c: 0, d: ratio, e: room * ratio, f: room * ratio };
    const cycleMs = (item.motion?.delayMs ?? 0) + (item.motion?.durationMs ?? 0) + REST_MS;
    return addSamplePainter((elapsedMs) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      drawTextAt(context, drawing, matrix, elapsedMs % cycleMs, cycleMs);
    }, cycleMs - REST_MS);
  }, [item]);
  return (
    <button type="button" className={styles.tile} aria-pressed={chosen} data-testid={testId} onClick={onChoose}>
      <canvas ref={canvasRef} className={styles.sample} aria-hidden="true" />
      <span className={styles.tileName}>{name}</span>
    </button>
  );
}
