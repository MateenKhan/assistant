import { inMsOf, kindOf, outMsOf, sourceMsOf, speedOf, type VideoClip } from '../video-clips';

const MS_PER_SECOND = 1000;
const LEAST_SECONDS = 0.1;

export type TrimEdge = 'start' | 'end';

export function trimmedVideoClip(clip: VideoClip, edge: TrimEdge, bySeconds: number): VideoClip {
  if (kindOf(clip) === 'photo') {
    if (edge === 'end')
      return {
        ...clip,
        seconds: Math.max(LEAST_SECONDS, clip.seconds + bySeconds),
      };
    const moved = Math.min(bySeconds, clip.seconds - LEAST_SECONDS);
    const shift = Math.max(-clip.startS, moved);
    return {
      ...clip,
      startS: clip.startS + shift,
      seconds: clip.seconds - shift,
    };
  }
  const speed = speedOf(clip);
  const leastMs = LEAST_SECONDS * MS_PER_SECOND * speed;
  const inMs = inMsOf(clip);
  const outMs = outMsOf(clip);
  if (edge === 'end') {
    const next = Math.min(sourceMsOf(clip), Math.max(inMs + leastMs, outMs + bySeconds * MS_PER_SECOND * speed));
    return { ...clip, outMs: next };
  }
  const wantedIn = inMs + bySeconds * MS_PER_SECOND * speed;
  const nextIn = Math.max(0, Math.min(outMs - leastMs, wantedIn));
  const shiftS = (nextIn - inMs) / speed / MS_PER_SECOND;
  const startS = clip.startS + shiftS;
  if (startS < 0) return clip;
  return { ...clip, inMs: nextIn, startS };
}
