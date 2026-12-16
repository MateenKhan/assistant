import { create } from 'zustand';
import type { ShapeId } from '../../cutting-room/plain/film-shapes';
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
  readonly custom: { readonly width: number; readonly height: number } | undefined;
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
  return Math.min(MOST_SIDE_PX, Math.max(LEAST_SIDE_PX, whole + (whole % 2)));
}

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

export function emptyBin(): void {
  useAnimateMedia.setState({ bin: [] });
}

export function addToBin(item: BinItem): void {
  useAnimateMedia.setState((state) => ({ bin: [...state.bin, item] }));
}
