import { create } from 'zustand';

type Listener = (ms: number, playing: boolean) => void;

export const usePlaying = create<{ playing: boolean }>(() => ({ playing: false }));

const listeners = new Set<Listener>();
let nowMs = 0;
let endMs = 0;
let frame = 0;
let clockStart = 0;
let msAtStart = 0;

function emit(): void {
  const playing = usePlaying.getState().playing;
  for (const listener of listeners) listener(nowMs, playing);
}

function tick(): void {
  nowMs = liveMs();
  if (nowMs >= endMs) {
    frame = 0;
    usePlaying.setState({ playing: false });
    emit();
    return;
  }
  emit();
  frame = requestAnimationFrame(tick);
}

export function playheadMs(): number {
  return nowMs;
}

export function liveMs(): number {
  if (!usePlaying.getState().playing) return nowMs;
  return Math.min(endMs, msAtStart + (performance.now() - clockStart));
}

export function onPlayhead(listener: Listener): () => void {
  listeners.add(listener);
  listener(nowMs, usePlaying.getState().playing);
  return () => listeners.delete(listener);
}

export function setFilmEnd(ms: number): void {
  endMs = ms;
  if (nowMs > endMs) seek(endMs);
}

export function seek(ms: number): void {
  nowMs = Math.min(Math.max(ms, 0), endMs);
  msAtStart = nowMs;
  clockStart = performance.now();
  emit();
}

export function pause(): void {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (!usePlaying.getState().playing) return;
  usePlaying.setState({ playing: false });
  emit();
}

export function play(): void {
  if (endMs <= 0 || usePlaying.getState().playing) return;
  if (nowMs >= endMs) nowMs = 0;
  msAtStart = nowMs;
  clockStart = performance.now();
  usePlaying.setState({ playing: true });
  emit();
  frame = requestAnimationFrame(tick);
}

export function togglePlay(): void {
  if (usePlaying.getState().playing) pause();
  else play();
}
