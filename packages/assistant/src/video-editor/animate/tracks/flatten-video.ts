import { inMsOf, kindOf, outMsOf, speedOf, type VideoClip } from '../video-clips';
import { stackedTopFirst } from './track-stack';

const MS_PER_SECOND = 1000;
const SLIVER_S = 1e-3;

function topAt(stacked: readonly VideoClip[], seconds: number): VideoClip | null {
  return stacked.find((clip) => seconds >= clip.startS && seconds < clip.startS + clip.seconds) ?? null;
}

function piece(clip: VideoClip, fromS: number, toS: number, part: number): VideoClip {
  const id = part === 0 ? clip.id : `${clip.id}-part-${part}`;
  const seconds = toS - fromS;
  if (kindOf(clip) === 'photo') return { ...clip, id, startS: fromS, seconds };
  const skipMs = (fromS - clip.startS) * speedOf(clip) * MS_PER_SECOND;
  const keepMs = seconds * speedOf(clip) * MS_PER_SECOND;
  const inMs = clip.reversed ? outMsOf(clip) - skipMs - keepMs : inMsOf(clip) + skipMs;
  return { ...clip, id, startS: fromS, seconds, inMs, outMs: inMs + keepMs, keyframes: part === 0 ? clip.keyframes : undefined };
}

export function flattenedVideoClips(clips: readonly VideoClip[]): VideoClip[] {
  const stacked = stackedTopFirst('video', clips);
  const cuts = [...new Set(clips.flatMap((clip) => [clip.startS, clip.startS + clip.seconds]))].sort((a, b) => a - b);
  const parts = new Map<string, number>();
  const out: VideoClip[] = [];
  let open: { clip: VideoClip; fromS: number } | null = null;
  const close = (toS: number): void => {
    if (!open || toS - open.fromS < SLIVER_S) return;
    const part = parts.get(open.clip.id) ?? 0;
    parts.set(open.clip.id, part + 1);
    out.push(piece(open.clip, open.fromS, toS, part));
  };
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const fromS = cuts[index];
    const top = topAt(stacked, (fromS + cuts[index + 1]) / 2);
    if (open && top?.id === open.clip.id) continue;
    close(fromS);
    open = top ? { clip: top, fromS } : null;
  }
  close(cuts[cuts.length - 1] ?? 0);
  return out;
}
