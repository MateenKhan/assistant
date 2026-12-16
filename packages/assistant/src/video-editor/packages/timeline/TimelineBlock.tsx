import { type PointerEvent as ReactPointerEvent, useRef } from 'react';
import { timelineHost } from './host-port';
import { useTimelineHost } from './host-scope';

const DRAG_START_PX = 3;
const MIN_BLOCK_PX = 18;
const MAGNET_THRESHOLD_S = 0.18;

export type DragMode = 'move' | 'start' | 'end';
type Drag = { readonly mode: DragMode; readonly dx: number };
type Press = {
  readonly x: number;
  readonly mode: DragMode;
  dx: number;
  rawDx: number;
  moved: boolean;
  frame: number;
};

export type TimelineBlockProps = {
  readonly lane: string;
  readonly blockKey: number;
  readonly ids: readonly number[];
  readonly startS: number;
  readonly endS: number;
  readonly title: string;
  readonly detail: string;
  readonly resizable: boolean;
  readonly startTrim?: boolean;
  readonly movable: boolean;
  readonly colour: string | null;
  readonly testId: string;
  readonly snapTargets: () => readonly number[];
  readonly onSnapGuide: (atS: number | null) => void;
  readonly onCommit: (mode: DragMode, bySeconds: number) => void;
  readonly onRazor?: (atS: number) => void;
};

function findSnapDelta(
  rawDeltaS: number,
  startS: number,
  endS: number,
  mode: DragMode,
  targets: readonly number[],
): { deltaS: number; guideS: number | null } {
  const { view, moves } = timelineHost();
  if (!view.get().snap) return { deltaS: rawDeltaS, guideS: null };
  let bestDist = MAGNET_THRESHOLD_S;
  let bestDelta = moves.snapSeconds(rawDeltaS);
  let guideS: number | null = null;
  for (const target of targets) {
    if (mode === 'move' || mode === 'start') {
      const dist = Math.abs(startS + rawDeltaS - target);
      if (dist < bestDist) {
        bestDist = dist;
        bestDelta = target - startS;
        guideS = target;
      }
    }
    if (mode === 'move' || mode === 'end') {
      const dist = Math.abs(endS + rawDeltaS - target);
      if (dist < bestDist) {
        bestDist = dist;
        bestDelta = target - endS;
        guideS = target;
      }
    }
  }
  return { deltaS: bestDelta, guideS };
}

export function TimelineBlock({
  lane,
  blockKey,
  ids,
  startS,
  endS,
  title,
  detail,
  resizable,
  startTrim = false,
  movable,
  colour,
  testId,
  snapTargets,
  onSnapGuide,
  onCommit,
  onRazor,
}: TimelineBlockProps): JSX.Element {
  const { view, classes } = useTimelineHost();
  const px = view.use((state) => state.pxPerSecond);
  const toolMode = view.use((state) => state.toolMode);
  const picked = view.use((state) => state.pick?.lane === lane && state.pick.key === blockKey);
  const press = useRef<Press | null>(null);
  const razor = toolMode === 'razor' && onRazor !== undefined;
  const left = startS * px;
  const width = Math.max(MIN_BLOCK_PX, (endS - startS) * px);

  const paint = (element: HTMLDivElement, drag: Drag | null): void => {
    const leftDelta = drag?.mode === 'move' || drag?.mode === 'start' ? drag.dx : 0;
    const widthDelta = drag?.mode === 'end' ? drag.dx : drag?.mode === 'start' ? -drag.dx : 0;
    element.style.transform = leftDelta === 0 ? '' : `translateX(${leftDelta}px)`;
    element.style.width = `${Math.max(MIN_BLOCK_PX, (endS - startS) * px + widthDelta)}px`;
    element.dataset.dragging = drag ? 'true' : 'false';
  };

  const release = (element: HTMLDivElement): Press | null => {
    const start = press.current;
    press.current = null;
    if (start?.frame) cancelAnimationFrame(start.frame);
    paint(element, null);
    onSnapGuide(null);
    return start;
  };

  const down = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.stopPropagation();
    if (razor) {
      const track = event.currentTarget.parentElement;
      if (track) {
        const rect = track.getBoundingClientRect();
        onRazor(Math.max(0, (event.clientX - rect.left) / px));
      }
      return;
    }
    const edgeAttr = (event.target as HTMLElement).dataset.edge;
    const mode: DragMode = edgeAttr === 'end' ? 'end' : edgeAttr === 'start' ? 'start' : 'move';
    view.patch({ pick: { lane, key: blockKey, ids } });
    if (mode === 'move' && !movable) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {
      x: event.clientX,
      mode,
      dx: 0,
      rawDx: 0,
      moved: false,
      frame: 0,
    };
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const start = press.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (!start.moved && Math.abs(dx) <= DRAG_START_PX) return;
    start.moved = true;
    start.rawDx = dx;
    if (start.frame) return;
    const element = event.currentTarget;
    start.frame = requestAnimationFrame(() => {
      start.frame = 0;
      const { deltaS, guideS } = findSnapDelta(start.rawDx / px, startS, endS, start.mode, snapTargets());
      start.dx = guideS !== null ? deltaS * px : start.rawDx;
      onSnapGuide(guideS);
      paint(element, { mode: start.mode, dx: start.dx });
    });
  };

  const up = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const start = release(event.currentTarget);
    if (!start) return;
    const dx = event.clientX - start.x;
    if (start.moved || Math.abs(dx) > DRAG_START_PX) {
      const { deltaS } = findSnapDelta(dx / px, startS, endS, start.mode, snapTargets());
      onCommit(start.mode, deltaS);
    }
  };

  return (
    <div
      className={classes.block}
      data-lane={lane}
      data-block-key={blockKey}
      data-picked={picked ? 'true' : 'false'}
      data-dragging="false"
      data-razor={razor ? 'true' : 'false'}
      data-testid={testId}
      style={{ left, width }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(event) => release(event.currentTarget)}
    >
      {startTrim && <span className={classes.blockEdgeStart} data-edge="start" data-testid={`${testId}-start`} />}
      {colour !== null && <span className={classes.blockSwatch} style={{ background: colour }} />}
      <span className={classes.blockText}>
        <span className={classes.blockTitle}>{title}</span>
        {detail && <span className={classes.blockDetail}>{detail}</span>}
      </span>
      {resizable && <span className={classes.blockEdge} data-edge="end" data-testid={`${testId}-end`} />}
    </div>
  );
}
