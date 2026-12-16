import { type RefObject, useEffect, useRef } from 'react';
import { createFrameFiller, type FrameFiller } from '../legacy/cutting-room/scrub-frames/frame-filler';
import { newScrubCover, paintScrubCover, type ScrubCover } from '../legacy/cutting-room/scrub-frames/scrub-cover';
import { markScrubbed, SCRUB_HOLD_MS, scrubbingAt } from '../legacy/cutting-room/scrub-frames/scrub-signal';
import { isPlayable, kindOf, useVideoClips, type VideoClip } from '../video-clips';

let filler: FrameFiller | null = null;
const painters = new Set<() => void>();

function wantedUrls(clips: readonly VideoClip[]): ReadonlySet<string> {
  return new Set(clips.filter((clip) => kindOf(clip) === 'video' && isPlayable(clip)).map((clip) => clip.url));
}

function sharedFiller(): FrameFiller {
  if (filler) return filler;
  const made = createFrameFiller(() => {
    for (const paint of painters) paint();
  });
  made.want(wantedUrls(useVideoClips.getState().clips));
  useVideoClips.subscribe((state, previous) => {
    if (state.clips !== previous.clips) made.want(wantedUrls(state.clips));
  });
  filler = made;
  return made;
}

export function useScrubCover(url: string, sourceSeconds: number, playing: boolean, active: boolean): RefObject<HTMLCanvasElement> {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cover = useRef<ScrubCover | null>(null);
  const seconds = useRef(sourceSeconds);
  seconds.current = sourceSeconds;
  useEffect(() => {
    const element = canvas.current;
    if (!active || !element) return undefined;
    const shared = sharedFiller();
    cover.current = newScrubCover(url, element);
    const paint = (): void => {
      if (cover.current) paintScrubCover(cover.current, shared.cache, seconds.current, scrubbingAt(performance.now()));
    };
    painters.add(paint);
    return () => {
      painters.delete(paint);
      cover.current = null;
    };
  }, [url, active]);
  useEffect(() => {
    if (!active || playing) return undefined;
    markScrubbed(performance.now());
    for (const paint of painters) paint();
    const settle = window.setTimeout(() => {
      for (const paint of painters) paint();
    }, SCRUB_HOLD_MS);
    return () => window.clearTimeout(settle);
  }, [sourceSeconds, playing, active]);
  return canvas;
}
