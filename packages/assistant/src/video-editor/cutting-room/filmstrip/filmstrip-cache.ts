import { sampleTimesMs } from './frame-times';

export const FRAME_HEIGHT_PX = 40;
const MS_PER_SECOND = 1000;
const FALLBACK_ASPECT = 16 / 9;

export type Frames = { readonly sprite: HTMLCanvasElement; readonly count: number; readonly durationMs: number; readonly frameWidthPx: number; readonly frameHeightPx: number };

type Entry = { frames: Frames | null; started: boolean; readonly listeners: Set<() => void> };

const entries = new Map<string, Entry>();
let queue: Promise<void> = Promise.resolve();

function entryOf(mediaId: string): Entry {
  let entry = entries.get(mediaId);
  if (!entry) {
    entry = { frames: null, started: false, listeners: new Set() };
    entries.set(mediaId, entry);
  }
  return entry;
}

function once(video: HTMLVideoElement, name: 'loadeddata' | 'seeked'): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      video.removeEventListener(name, onEvent);
      video.removeEventListener('error', onError);
      resolve(ok);
    };
    const onEvent = () => done(true);
    const onError = () => done(false);
    video.addEventListener(name, onEvent);
    video.addEventListener('error', onError);
  });
}

async function framesOf(url: string): Promise<Frames | null> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const loaded = once(video, 'loadeddata');
  video.src = url;
  try {
    if (!(await loaded)) return null;
    const durationMs = video.duration * MS_PER_SECOND;
    const times = sampleTimesMs(durationMs);
    if (times.length === 0) return null;
    const aspect = video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : FALLBACK_ASPECT;
    const frameWidthPx = Math.round(FRAME_HEIGHT_PX * aspect);
    const sprite = document.createElement('canvas');
    sprite.width = frameWidthPx * times.length;
    sprite.height = FRAME_HEIGHT_PX;
    const context = sprite.getContext('2d');
    if (!context) return null;
    for (let index = 0; index < times.length; index += 1) {
      const seeked = once(video, 'seeked');
      video.currentTime = times[index] / MS_PER_SECOND;
      if (!(await seeked)) return null;
      context.drawImage(video, index * frameWidthPx, 0, frameWidthPx, FRAME_HEIGHT_PX);
    }
    return { sprite, count: times.length, durationMs, frameWidthPx, frameHeightPx: FRAME_HEIGHT_PX };
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}

async function load(url: string, entry: Entry): Promise<void> {
  entry.frames = await framesOf(url).catch(() => null);
  if (!entry.frames) {
    entry.started = false;
    return;
  }
  for (const listener of entry.listeners) listener();
}

export function requestFrames(mediaId: string, url: string): void {
  const entry = entryOf(mediaId);
  if (entry.started || entry.frames) return;
  entry.started = true;
  queue = queue.then(() => load(url, entry));
}

export function subscribeFrames(mediaId: string, listener: () => void): () => void {
  const { listeners } = entryOf(mediaId);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function framesFor(mediaId: string): Frames | null {
  return entries.get(mediaId)?.frames ?? null;
}
