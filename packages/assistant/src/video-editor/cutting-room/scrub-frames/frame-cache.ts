export const SCRUB_FRAMES_PER_SECOND = 8;
export const MAX_FRAMES_PER_CLIP = 120;
export const MAX_CLIPS = 4;
export const NO_SLOT = -1;

export interface FrameCacheOptions<T> {
  readonly framesPerSecond: number;
  readonly maxFramesPerClip: number;
  readonly maxClips: number;
  readonly release: (frame: T) => void;
}

interface Clip<T> {
  readonly durationS: number;
  readonly slots: (T | null)[];
  filled: number;
  usedAt: number;
}

export interface FrameCache<T> {
  plan(src: string, durationS: number): number;
  slotCount(src: string): number;
  slotSeconds(src: string, slot: number): number;
  put(src: string, slot: number, frame: T): boolean;
  nearestSlot(src: string, seconds: number): number;
  frameAt(src: string, slot: number): T | null;
  filledCount(src: string): number;
  framesHeld(): number;
  has(src: string): boolean;
  keepOnly(srcs: ReadonlySet<string>): void;
  clear(): void;
}

export function slotsFor(durationS: number, framesPerSecond: number, maxFrames: number): number {
  if (!(durationS > 0)) return 0;
  return Math.max(1, Math.min(maxFrames, Math.ceil(durationS * framesPerSecond)));
}

export function fillOrder(count: number): number[] {
  const order: number[] = [];
  const seen = new Uint8Array(count);
  let step = 1;
  while (step * 2 < count) step *= 2;
  for (; step >= 1; step /= 2) {
    for (let slot = 0; slot < count; slot += step) {
      if (seen[slot]) continue;
      seen[slot] = 1;
      order.push(slot);
    }
  }
  return order;
}

export function createFrameCache<T>(options: FrameCacheOptions<T>): FrameCache<T> {
  const clips = new Map<string, Clip<T>>();
  let clock = 0;

  const releaseClip = (clip: Clip<T>): void => {
    for (const frame of clip.slots) if (frame !== null) options.release(frame);
  };

  const evictOldest = (): void => {
    let oldestSrc: string | null = null;
    let oldestAt = Number.POSITIVE_INFINITY;
    for (const [src, clip] of clips) {
      if (clip.usedAt >= oldestAt) continue;
      oldestAt = clip.usedAt;
      oldestSrc = src;
    }
    if (oldestSrc === null) return;
    const clip = clips.get(oldestSrc);
    if (clip) releaseClip(clip);
    clips.delete(oldestSrc);
  };

  const touch = (clip: Clip<T>): Clip<T> => {
    clock += 1;
    clip.usedAt = clock;
    return clip;
  };

  const slotSecondsOf = (clip: Clip<T>, slot: number): number => (clip.slots.length <= 1 ? 0 : (slot * clip.durationS) / clip.slots.length);

  return {
    plan(src, durationS) {
      const known = clips.get(src);
      if (known) return touch(known).slots.length;
      const count = slotsFor(durationS, options.framesPerSecond, options.maxFramesPerClip);
      if (count === 0) return 0;
      while (clips.size >= options.maxClips) evictOldest();
      clips.set(src, touch({ durationS, slots: new Array<T | null>(count).fill(null), filled: 0, usedAt: 0 }));
      return count;
    },
    slotCount: (src) => clips.get(src)?.slots.length ?? 0,
    slotSeconds(src, slot) {
      const clip = clips.get(src);
      return clip ? slotSecondsOf(clip, slot) : 0;
    },
    put(src, slot, frame) {
      const clip = clips.get(src);
      if (!clip || slot < 0 || slot >= clip.slots.length) {
        options.release(frame);
        return false;
      }
      const old = clip.slots[slot];
      if (old !== null) options.release(old);
      else clip.filled += 1;
      clip.slots[slot] = frame;
      return true;
    },
    nearestSlot(src, seconds) {
      const clip = clips.get(src);
      if (!clip || clip.filled === 0) return NO_SLOT;
      const count = clip.slots.length;
      const wanted = Math.min(count - 1, Math.max(0, Math.round((seconds / clip.durationS) * count)));
      for (let reach = 0; reach < count; reach += 1) {
        if (wanted - reach >= 0 && clip.slots[wanted - reach] !== null) return wanted - reach;
        if (wanted + reach < count && clip.slots[wanted + reach] !== null) return wanted + reach;
      }
      return NO_SLOT;
    },
    frameAt: (src, slot) => clips.get(src)?.slots[slot] ?? null,
    filledCount: (src) => clips.get(src)?.filled ?? 0,
    framesHeld() {
      let held = 0;
      for (const clip of clips.values()) held += clip.filled;
      return held;
    },
    has: (src) => clips.has(src),
    keepOnly(srcs) {
      for (const [src, clip] of clips) {
        if (srcs.has(src)) continue;
        releaseClip(clip);
        clips.delete(src);
      }
    },
    clear() {
      for (const clip of clips.values()) releaseClip(clip);
      clips.clear();
    },
  };
}
