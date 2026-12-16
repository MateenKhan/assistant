import { useLayoutEffect, useRef } from 'react';
import { DEFAULT_CAPTION_ITEM } from '../text/caption-item';
import type { CaptionStyleRow } from '../text/caption-styles';
import { drawText, prepareTextDrawing } from '../text/draw';
import { FIRST_FONT, fontRow } from '../text/font-catalogue';
import styles from './sheets-view.module.css';

const SAMPLE_WORDS = 'Say hello';
const SAMPLE_BASE_SIZE_PX = 14;
const SAMPLE_HIGHLIGHT = 0;

type Props = { readonly row: CaptionStyleRow; readonly fontId: string; readonly chosen: boolean; readonly onChoose: () => void };

export function CaptionStyleTile({ row, fontId, chosen, onChoose }: Readonly<Props>): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const item = { ...DEFAULT_CAPTION_ITEM, words: SAMPLE_WORDS, fontId: row.fontId ?? fontId, colour: row.colour, caption: { styleId: row.id, highlight: row.highlight } };
    const drawing = prepareTextDrawing(context, item, fontRow(item.fontId) ?? FIRST_FONT, SAMPLE_BASE_SIZE_PX);
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(drawing.layout.width * ratio);
    canvas.height = Math.ceil(drawing.layout.height * ratio);
    canvas.style.width = `${drawing.layout.width}px`;
    drawText(context, drawing, { a: ratio, b: 0, c: 0, d: ratio, e: 0, f: 0 }, SAMPLE_HIGHLIGHT);
  }, [row, fontId]);
  return (
    <button type="button" className={styles.tile} aria-pressed={chosen} data-testid={`cutting-caption-style-${row.id}`} onClick={onChoose}>
      <canvas ref={canvasRef} className={styles.sample} aria-hidden="true" />
      <span className={styles.tileName}>{row.name}</span>
    </button>
  );
}
