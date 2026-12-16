export type DragAxis = 'undecided' | 'sideways' | 'vertical';

export type TouchDragPath = 'axis-lock' | 'today';

export const AXIS_SLOP_PX = 10;
export const EDGE_ZONE_PX = 40;
export const EDGE_MAX_PX_PER_SECOND = 600;

export function touchDragPath(pointerType: string, phone: boolean): TouchDragPath {
  return phone && pointerType === 'touch' ? 'axis-lock' : 'today';
}

export function lockAxis(current: DragAxis, dx: number, dy: number, slopPx: number = AXIS_SLOP_PX): DragAxis {
  if (current !== 'undecided') return current;
  const across = Math.abs(dx);
  const down = Math.abs(dy);
  if (across < slopPx && down < slopPx) return 'undecided';
  return across >= down ? 'sideways' : 'vertical';
}

export function fingerSeconds(
  clientX: number,
  trackLeftAtStart: number,
  scrollLeftAtStart: number,
  scrollLeftNow: number,
  pxPerSecond: number,
): number {
  return Math.max(0, (clientX - trackLeftAtStart + scrollLeftNow - scrollLeftAtStart) / pxPerSecond);
}

export function verticalScrollTop(scrollTopAtStart: number, startY: number, clientY: number): number {
  return Math.max(0, scrollTopAtStart - (clientY - startY));
}

export function edgeFollowPxPerSecond(
  clientX: number,
  viewLeft: number,
  viewRight: number,
  zonePx: number = EDGE_ZONE_PX,
  maxPxPerSecond: number = EDGE_MAX_PX_PER_SECOND,
): number {
  const intoLeft = viewLeft + zonePx - clientX;
  if (intoLeft > 0) return -maxPxPerSecond * Math.min(1, intoLeft / zonePx);
  const intoRight = clientX - (viewRight - zonePx);
  if (intoRight > 0) return maxPxPerSecond * Math.min(1, intoRight / zonePx);
  return 0;
}
