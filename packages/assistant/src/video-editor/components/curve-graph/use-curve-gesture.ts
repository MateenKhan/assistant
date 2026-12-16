import { useRef, type PointerEvent, type WheelEvent } from 'react';
import { INSET_LEFT_PX, INSET_Y_PX, pannedView, plotBox, pinchView, pxToHeightShare, pxToShare, zoomedView, type GraphBox, type GraphView } from '../../curve-graph/graph-scale';

export const LINE_REACH_PX = 22;
export const POINT_REACH_PX = 22;
export const WHEEL_ZOOM_PER_PX = 0.002;

export type CurveGestureActions = {
  readonly view: () => GraphView;
  readonly setView: (view: GraphView) => void;
  readonly linePx: () => number;
  readonly pointAt: (x: number, y: number) => number | null;
  readonly lineStart: () => void;
  readonly lineMove: (share: number) => void;
  readonly lineEnd: () => void;
  readonly pointStart: (index: number) => void;
  readonly pointMove: (index: number, share: number, heightShare: number) => void;
  readonly pointEnd: () => void;
};

type Mode =
  | { readonly kind: 'line' }
  | { readonly kind: 'point'; readonly index: number }
  | { readonly kind: 'pan'; readonly startX: number; readonly startView: GraphView }
  | { readonly kind: 'pinch'; readonly startView: GraphView; readonly startGap: number; readonly startMid: number };

export type CurveGesture = {
  readonly onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerEnd: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onWheel: (event: WheelEvent<HTMLDivElement>) => void;
};

function boxOf(element: HTMLElement): { readonly box: GraphBox; readonly left: number; readonly top: number } {
  const rect = element.getBoundingClientRect();
  return { box: plotBox({ width: rect.width, height: rect.height }), left: rect.left + INSET_LEFT_PX, top: rect.top + INSET_Y_PX };
}

export function useCurveGesture(actions: CurveGestureActions): CurveGesture {
  const pointers = useRef(new Map<number, number>());
  const mode = useRef<Mode | null>(null);
  const finish = (): void => {
    const was = mode.current;
    mode.current = null;
    if (was?.kind === 'line') actions.lineEnd();
    if (was?.kind === 'point') actions.pointEnd();
  };
  const twoFingers = (element: HTMLElement): { readonly gap: number; readonly mid: number } => {
    const { left } = boxOf(element);
    const [a, b] = [...pointers.current.values()];
    return { gap: Math.abs(a - b), mid: (a + b) / 2 - left };
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, event.clientX);
    if (pointers.current.size === 2) {
      finish();
      const { gap, mid } = twoFingers(element);
      mode.current = { kind: 'pinch', startView: actions.view(), startGap: gap, startMid: mid };
      return;
    }
    if (pointers.current.size > 2) return;
    const { left, top } = boxOf(element);
    const x = event.clientX - left;
    const y = event.clientY - top;
    const point = actions.pointAt(x, y);
    if (point !== null) {
      mode.current = { kind: 'point', index: point };
      actions.pointStart(point);
    } else if (Math.abs(x - actions.linePx()) <= LINE_REACH_PX) {
      mode.current = { kind: 'line' };
      actions.lineStart();
    } else mode.current = { kind: 'pan', startX: event.clientX, startView: actions.view() };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, event.clientX);
    const now = mode.current;
    if (!now) return;
    const element = event.currentTarget;
    const { box, left, top } = boxOf(element);
    if (now.kind === 'pinch' && pointers.current.size === 2) {
      const { gap, mid } = twoFingers(element);
      actions.setView(pinchView(now.startView, box, now.startGap, gap, now.startMid, mid));
    } else if (now.kind === 'pan') actions.setView(pannedView(now.startView, box, event.clientX - now.startX));
    else if (now.kind === 'line') actions.lineMove(Math.min(1, Math.max(0, pxToShare(actions.view(), box, event.clientX - left))));
    else if (now.kind === 'point') actions.pointMove(now.index, pxToShare(actions.view(), box, event.clientX - left), pxToHeightShare(box, event.clientY - top));
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>): void => {
    pointers.current.delete(event.pointerId);
    if (mode.current?.kind === 'pinch' && pointers.current.size > 0) {
      mode.current = null;
      return;
    }
    if (pointers.current.size === 0) finish();
  };
  const onWheel = (event: WheelEvent<HTMLDivElement>): void => {
    const { box, left } = boxOf(event.currentTarget);
    const view = actions.view();
    actions.setView(zoomedView(view, Math.exp(-event.deltaY * WHEEL_ZOOM_PER_PX), pxToShare(view, box, event.clientX - left)));
  };
  return { onPointerDown, onPointerMove, onPointerEnd, onWheel };
}
