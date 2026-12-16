import { useEffect, useRef } from 'react';
import type { MicLevels } from './mic-levels';
import { createPeakRing, createSoundLineFrame, type SoundLineSize } from './sound-line-draw';
import './voice.css';

export type SoundLineProps = {
  levels: MicLevels;
  barEveryMs: number;
  'data-testid': string;
};

export function SoundLine({ levels, barEveryMs, 'data-testid': testId }: SoundLineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const size: SoundLineSize = { width: 1, height: 1, ratio: 1, colour: 'transparent' };
    const fit = (): void => {
      size.ratio = window.devicePixelRatio || 1;
      size.width = Math.max(1, Math.round(canvas.clientWidth * size.ratio));
      size.height = Math.max(1, Math.round(canvas.clientHeight * size.ratio));
      size.colour = getComputedStyle(canvas).color;
      canvas.width = size.width;
      canvas.height = size.height;
    };
    fit();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    observer?.observe(canvas);
    const frame = createSoundLineFrame(context, createPeakRing(), size, levels.peak, barEveryMs);
    let id = 0;
    const loop = (time: number): void => {
      frame(time);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      observer?.disconnect();
    };
  }, [levels, barEveryMs]);

  return <canvas ref={canvasRef} className="assistant-sound-line" aria-hidden="true" data-testid={testId} />;
}
