import { create } from 'zustand';
import type { ShapeId } from '../legacy/cutting-room/plain/film-shapes';
import type { VideoClipKind } from '../video-clips';

export type BinItem = {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly kind: VideoClipKind;
  readonly durationMs: number;
  readonly takeId?: string;
};

type MediaState = {
  readonly bin: readonly BinItem[];
  readonly shape: ShapeId | undefined;
  /** A frame size of your own (Custom), in pixels; it replaces the platform shape. */
  readonly custom: { readonly width: number; readonly height: number } | undefined;
  /** The film's frame rate; the export starts on it. */
  readonly fps: number | undefined;
  readonly handles: boolean;
  readonly cropping: boolean;
  readonly problem: string | null;
};

export const useAnimateMedia = create<MediaState>(() => ({
  bin: [],
  shape: undefined,
  custom: undefined,
  fps: undefined,
  handles: false,
  cropping: false,
  problem: null,
}));

export function setFilmShape(shape: ShapeId | undefined): void {
  useAnimateMedia.setState({ shape: shape === 'original' ? undefined : shape, custom: undefined });
}

const LEAST_SIDE_PX = 16;
const MOST_SIDE_PX = 8192;

function side(value: number): number {
  const whole = Math.round(Number.isFinite(value) ? value : 0);
  // Video encoders want even sides.
  return Math.min(MOST_SIDE_PX, Math.max(LEAST_SIDE_PX, whole + (whole % 2)));
}

/** A frame of your own size, like Premiere's Sequence Settings. */
export function setCustomFrame(width: number, height: number): void {
  useAnimateMedia.setState({ shape: undefined, custom: { width: side(width), height: side(height) } });
}

export function setFilmFps(fps: number | undefined): void {
  useAnimateMedia.setState({ fps: fps !== undefined && Number.isFinite(fps) && fps > 0 ? fps : undefined });
}

export function showHandles(on: boolean): void {
  useAnimateMedia.setState({ handles: on, ...(on ? {} : { cropping: false }) });
}

export function toggleCropping(): void {
  useAnimateMedia.setState((state) => ({ cropping: !state.cropping }));
}

export function setMediaProblem(problem: string | null): void {
  useAnimateMedia.setState({ problem });
}

export function addToBin(item: BinItem): void {
  useAnimateMedia.setState((state) => ({ bin: [...state.bin, item] }));
}
