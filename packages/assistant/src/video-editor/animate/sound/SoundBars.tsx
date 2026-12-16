import { useEffect, useRef } from 'react';
import { barsOf, loudestOf, type Peaks } from '../legacy/cutting-room/waves/peaks';
import styles from './sound-bars.module.css';
import { lineGainAt, type VolumeLine } from './volume-line';

const BAR_PX = 4;
const BAR_WIDTH_SHARE = 0.7;
const MOST_BARS = 2000;
const MOST_CANVAS_PX = 8000;
const LEAST_BAR_PX = 1;
const HEIGHT_SHARE = 0.8;
const QUIETEST_LOUDEST = 0.05;
const BAR_COLOURS = { dark: 'rgba(8, 4, 24, 0.82)', light: 'rgba(255, 255, 255, 0.95)' } as const;

export type SoundLevel = { readonly volume: number; readonly fadeInMs: number; readonly fadeOutMs: number; readonly line?: VolumeLine };

const FULL_LEVEL: SoundLevel = { volume: 1, fadeInMs: 0, fadeOutMs: 0 };

type Props = {
  readonly peaks: Peaks | null;
  readonly inMs: number;
  readonly rate: number;
  readonly lengthMs: number;
  readonly widthPx: number;
  readonly level?: SoundLevel;
  readonly band?: 'whole' | 'bottom';
  readonly ink?: keyof typeof BAR_COLOURS;
  readonly testId?: string;
};

export function levelAt(level: SoundLevel, localMs: number, lengthMs: number): number {
  const fadeIn = level.fadeInMs > 0 ? Math.min(1, localMs / level.fadeInMs) : 1;
  const fadeOut = level.fadeOutMs > 0 ? Math.min(1, (lengthMs - localMs) / level.fadeOutMs) : 1;
  return Math.max(0, Math.min(1, level.volume * lineGainAt(level.line, localMs) * Math.max(0, Math.min(fadeIn, fadeOut))));
}

function draw(canvas: HTMLCanvasElement, bars: Float32Array, level: SoundLevel, lengthMs: number, colour: string): void {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.min(MOST_CANVAS_PX, Math.round(canvas.clientWidth * ratio)));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context || bars.length === 0) return;
  context.clearRect(0, 0, width, height);
  context.fillStyle = colour;
  const step = width / bars.length;
  const barWidth = Math.max(LEAST_BAR_PX, step * BAR_WIDTH_SHARE);
  const middle = height / 2;
  const scale = 1 / Math.max(QUIETEST_LOUDEST, loudestOf(bars));
  for (let bar = 0; bar < bars.length; bar += 1) {
    const localMs = ((bar + 0.5) / bars.length) * lengthMs;
    const half = Math.max(LEAST_BAR_PX, (bars[bar] * scale * levelAt(level, localMs, lengthMs) * height * HEIGHT_SHARE) / 2);
    context.fillRect(bar * step, middle - half, barWidth, half * 2);
  }
}

export function SoundBars({
  peaks,
  inMs,
  rate,
  lengthMs,
  widthPx,
  level = FULL_LEVEL,
  band = 'whole',
  ink = band === 'bottom' ? 'light' : 'dark',
  testId = 'sound-bars',
}: Props): JSX.Element | null {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wantedBars = Math.max(1, Math.min(MOST_BARS, Math.floor(widthPx / BAR_PX)));
  const { volume, fadeInMs, fadeOutMs, line } = level;
  useEffect(() => {
    if (!canvas.current || !peaks) return;
    const bars = barsOf(peaks, inMs, inMs + lengthMs * rate, wantedBars);
    draw(canvas.current, bars, { volume, fadeInMs, fadeOutMs, line }, lengthMs, BAR_COLOURS[ink]);
  }, [peaks, inMs, rate, lengthMs, wantedBars, volume, fadeInMs, fadeOutMs, line, ink]);
  if (!peaks) return null;
  return <canvas ref={canvas} className={styles.bars} data-band={band} data-testid={testId} data-bars={wantedBars} aria-hidden="true" />;
}
