import { primeVideo } from '../stage/video-element';
import { createFrameCache, fillOrder, MAX_CLIPS, MAX_FRAMES_PER_CLIP, SCRUB_FRAMES_PER_SECOND, type FrameCache } from './frame-cache';

export const SCRUB_FRAME_WIDTH_PX = 160;
const SEEK_GIVE_UP_MS = 4000;
const HAVE_CURRENT_DATA = 2;

export type ScrubFrame = ImageBitmap | HTMLCanvasElement;

export interface FrameFiller {
  readonly cache: FrameCache<ScrubFrame>;
  want(srcs: ReadonlySet<string>): void;
  stop(): void;
}

function releaseFrame(frame: ScrubFrame): void {
  if ('close' in frame) frame.close();
}

function waitFor(video: HTMLVideoElement, type: string): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish(false), SEEK_GIVE_UP_MS);
    const failed = (): void => finish(false);
    const done = (): void => finish(true);
    function finish(ok: boolean): void {
      window.clearTimeout(timer);
      video.removeEventListener(type, done);
      video.removeEventListener('error', failed);
      resolve(ok);
    }
    video.addEventListener(type, done);
    video.addEventListener('error', failed);
  });
}

async function snapshot(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<ScrubFrame | null> {
  const context = canvas.getContext('2d');
  if (!context || video.readyState < HAVE_CURRENT_DATA) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  if (typeof createImageBitmap === 'function') return createImageBitmap(canvas);
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')?.drawImage(canvas, 0, 0);
  return copy;
}

export function createFrameFiller(onFilled: (src: string, count: number) => void): FrameFiller {
  const cache = createFrameCache<ScrubFrame>({ framesPerSecond: SCRUB_FRAMES_PER_SECOND, maxFramesPerClip: MAX_FRAMES_PER_CLIP, maxClips: MAX_CLIPS, release: releaseFrame });
  let wanted: ReadonlySet<string> = new Set();
  const done = new Set<string>();
  let running = false;
  let stopped = false;
  let video: HTMLVideoElement | null = null;

  const hiddenVideo = (): HTMLVideoElement => {
    if (video) return video;
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    return video;
  };

  const fill = async (src: string): Promise<void> => {
    const source = hiddenVideo();
    const loaded = waitFor(source, 'loadeddata');
    source.src = src;
    primeVideo(source);
    if (!(await loaded) || stopped || !wanted.has(src)) return;
    const count = cache.plan(src, source.duration);
    if (count === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = SCRUB_FRAME_WIDTH_PX;
    canvas.height = Math.max(1, Math.round((SCRUB_FRAME_WIDTH_PX * source.videoHeight) / Math.max(1, source.videoWidth)));
    for (const slot of fillOrder(count)) {
      if (stopped || !wanted.has(src) || !cache.has(src)) return;
      source.pause();
      const landed = waitFor(source, 'seeked');
      source.currentTime = cache.slotSeconds(src, slot);
      if (!(await landed)) continue;
      const frame = await snapshot(source, canvas);
      if (!frame) continue;
      if (stopped || !cache.put(src, slot, frame)) return;
      onFilled(src, cache.filledCount(src));
    }
  };

  const run = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      for (let next = nextSrc(); next !== null && !stopped; next = nextSrc()) {
        done.add(next);
        await fill(next);
      }
    } finally {
      running = false;
    }
  };

  const nextSrc = (): string | null => {
    for (const src of wanted) if (!done.has(src)) return src;
    return null;
  };

  return {
    cache,
    want(srcs) {
      stopped = false;
      wanted = srcs;
      cache.keepOnly(srcs);
      for (const src of [...done]) if (!srcs.has(src)) done.delete(src);
      void run();
    },
    stop() {
      stopped = true;
      cache.clear();
      if (!video) return;
      video.pause();
      video.removeAttribute('src');
      video.load();
      video = null;
    },
  };
}
