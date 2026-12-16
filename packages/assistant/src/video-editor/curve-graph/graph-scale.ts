export type GraphView = { readonly from: number; readonly to: number };

export type GraphBox = { readonly width: number; readonly height: number };

export const WHOLE_SHOT: GraphView = { from: 0, to: 1 };
export const CLOSEST_VIEW_SHARE = 0.05;

export const HANDLE_RADIUS_PX = 12;
export const HANDLE_STROKE_PX = 3;
export const FOCUS_RING_PX = 2;
export const AXIS_BAND_PX = 28;
export const INSET_Y_PX = Math.ceil(HANDLE_RADIUS_PX + HANDLE_STROKE_PX / 2 + FOCUS_RING_PX);
export const INSET_RIGHT_PX = INSET_Y_PX;
export const INSET_LEFT_PX = INSET_Y_PX + AXIS_BAND_PX;

export function plotBox(frame: GraphBox): GraphBox {
  return { width: Math.max(0, frame.width - INSET_LEFT_PX - INSET_RIGHT_PX), height: Math.max(0, frame.height - 2 * INSET_Y_PX) };
}

export function clampShare(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

export function shareToPx(view: GraphView, box: GraphBox, share: number): number {
  return ((share - view.from) / (view.to - view.from)) * box.width;
}

export function pxToShare(view: GraphView, box: GraphBox, px: number): number {
  return view.from + (box.width > 0 ? px / box.width : 0) * (view.to - view.from);
}

export function heightShareToPx(box: GraphBox, share: number): number {
  return box.height * (1 - share);
}

export function pxToHeightShare(box: GraphBox, px: number): number {
  return box.height > 0 ? 1 - px / box.height : 0;
}

export function clampView(from: number, width: number): GraphView {
  const shown = clampShare(width, CLOSEST_VIEW_SHARE, 1);
  const start = clampShare(from, 0, 1 - shown);
  return { from: start, to: start + shown };
}

export function zoomedView(view: GraphView, factor: number, anchorTime: number): GraphView {
  const width = view.to - view.from;
  const next = clampShare(width / (factor > 0 ? factor : 1), CLOSEST_VIEW_SHARE, 1);
  const anchorShare = width > 0 ? (anchorTime - view.from) / width : 0;
  return clampView(anchorTime - anchorShare * next, next);
}

export function pannedView(view: GraphView, box: GraphBox, travelPx: number): GraphView {
  const width = view.to - view.from;
  return clampView(view.from - (box.width > 0 ? travelPx / box.width : 0) * width, width);
}

export function pinchView(start: GraphView, box: GraphBox, startGapPx: number, gapPx: number, startMidPx: number, midPx: number): GraphView {
  const anchor = pxToShare(start, box, startMidPx);
  const width = start.to - start.from;
  const next = clampShare(startGapPx > 0 && gapPx > 0 ? (width * startGapPx) / gapPx : width, CLOSEST_VIEW_SHARE, 1);
  return clampView(anchor - (box.width > 0 ? midPx / box.width : 0) * next, next);
}

export function nearestIndex(count: number, gapAt: (index: number) => number, reachPx: number): number | null {
  let best: number | null = null;
  let bestGap = reachPx;
  for (let index = 0; index < count; index += 1) {
    const gap = gapAt(index);
    if (gap <= bestGap) {
      bestGap = gap;
      best = index;
    }
  }
  return best;
}
