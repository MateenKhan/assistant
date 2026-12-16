import { type RefObject, useEffect } from 'react';
import { useTimelineHost } from './host-scope';
import { LANE_HEADER_PX } from './timeline-size';

const MS_PER_SECOND = 1000;
const FOLLOW_SHARE_OF_VIEW = 0.4;

export type FollowView = {
  readonly linePx: number;
  readonly lengthPx: number;
  readonly scrollLeftPx: number;
  readonly viewWidthPx: number;
  readonly headerPx: number;
};

export function followScrollLeft({ linePx, lengthPx, scrollLeftPx, viewWidthPx, headerPx }: FollowView): number {
  const lanesPx = Math.max(0, viewWidthPx - headerPx);
  const hiddenPx = Math.max(0, lengthPx - lanesPx);
  const restPx = lanesPx * FOLLOW_SHARE_OF_VIEW;
  const shownPx = linePx - scrollLeftPx;
  if (shownPx >= 0 && shownPx <= restPx) return scrollLeftPx;
  const wantedPx = Math.min(Math.max(0, linePx - restPx), hiddenPx);
  return shownPx < 0 ? wantedPx : Math.max(scrollLeftPx, wantedPx);
}

export function usePlayFollow(scrollRef: RefObject<HTMLDivElement>): void {
  const { view } = useTimelineHost();
  useEffect(() => {
    return view.subscribe((state, before) => {
      const scroller = scrollRef.current;
      if (!scroller || !state.playing || state.playMs === before.playMs) return;
      const pxPerMs = state.pxPerSecond / MS_PER_SECOND;
      const wanted = followScrollLeft({
        linePx: state.playMs * pxPerMs,
        lengthPx: state.lengthMs * pxPerMs,
        scrollLeftPx: scroller.scrollLeft,
        viewWidthPx: state.viewWidth,
        headerPx: LANE_HEADER_PX,
      });
      if (wanted !== scroller.scrollLeft) scroller.scrollLeft = wanted;
    });
  }, [scrollRef]);
}
