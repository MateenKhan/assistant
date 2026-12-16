import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { BeatLines } from './BeatLines';
import { useClipDrag } from './clip-drag';
import { type TimelineHost, timelineHost } from './host-port';
import { type Box, boxSelection, itemsInBox, type MarqueeItem, useMarqueePicks } from './marquee';
import { usePlayFollow } from './play-follow';
import { useRowDrag } from './row-drag';
import { type PlayLineSnapper, playLineSnapper, provideSnapGuide, snapTargetsMs } from './snap';
import { provideTimelineSecondsAt } from './timeline-geometry';
import { LANE_HEADER_PX, TIMELINE_TEST_ID } from './timeline-size';
import { touchDragPath } from './touch-drag-axis';
import { usePhoneTouchDrag } from './use-phone-touch-drag';

const HIDDEN_ROW: CSSProperties = { display: 'none' };
const PHONE_ROOT: CSSProperties = { touchAction: 'none' };
const MS_PER_SECOND = 1000;
const TOUCH_AXIS_LOCK_PX = 8;
const WHEEL_ZOOM_STEP = 1.12;
const PINCH_LEAST_PX = 10;
const RULER_TEST_ID = 'animate-ruler';
const ON_RULER = `[data-testid="${RULER_TEST_ID}"]`;
/** A press on empty track space that moves further than this draws a selection box instead of moving the play line. */
const MARQUEE_START_PX = 4;

type MarqueePress = {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly add: boolean;
  active: boolean;
  before: readonly MarqueeItem[];
};

function boxOf(press: MarqueePress, x: number, y: number): Box {
  return { left: Math.min(press.x, x), top: Math.min(press.y, y), right: Math.max(press.x, x), bottom: Math.max(press.y, y) };
}
const OWN_DRAG = 'button, input, select, textarea, a, [data-edge], [data-scrub-stop], [data-lane]';

function Ruler({ seconds, px }: Readonly<{ seconds: number; px: number }>): JSX.Element {
  const { classes } = timelineHost();
  const step = px < 40 ? 2 : 1;
  const marks = [];
  for (let s = 0; s <= seconds; s += step) marks.push(s);
  return (
    <div className={classes.ruler} style={{ width: seconds * px }}>
      {marks.map((s) => (
        <span key={s} className={classes.tick} style={{ left: s * px }}>
          {s}s
        </span>
      ))}
    </div>
  );
}

function usePlayLine(ref: RefObject<HTMLDivElement>): void {
  useLayoutEffect(() => {
    const { view } = timelineHost();
    const place = (): void => {
      const line = ref.current;
      const { playMs, pxPerSecond } = view.get();
      if (line) line.style.transform = `translateX(${LANE_HEADER_PX + (playMs / MS_PER_SECOND) * pxPerSecond}px)`;
    };
    place();
    return view.subscribe((state, before) => {
      if (state.playMs !== before.playMs || state.pxPerSecond !== before.pxPerSecond) place();
    });
  }, [ref]);
}

function useViewWidth(ref: RefObject<HTMLDivElement>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const { view } = timelineHost();
    const observer = new ResizeObserver(() => view.patch({ viewWidth: element.clientWidth }));
    observer.observe(element);
    view.patch({ viewWidth: element.clientWidth });
    return () => observer.disconnect();
  }, [ref]);
}

const BELOW_TRACKS: CSSProperties = { touchAction: 'pan-y', height: 0 };

function useFillBelow(root: RefObject<HTMLDivElement>, inner: RefObject<HTMLDivElement>, below: RefObject<HTMLDivElement>): void {
  useEffect(() => {
    const rootElement = root.current;
    const innerElement = inner.current;
    if (!rootElement || !innerElement) return undefined;
    const fit = (): void => {
      const filler = below.current;
      if (!filler) return;
      const spare = rootElement.clientHeight - innerElement.offsetHeight;
      filler.style.height = `${Math.max(0, spare)}px`;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(rootElement);
    observer.observe(innerElement);
    fit();
    return () => observer.disconnect();
  }, [root, inner, below]);
}

function ownsItsDrag(host: TimelineHost, event: ReactPointerEvent): boolean {
  const target = event.target as Element;
  const stop = `${OWN_DRAG}, .${host.classes.block}, .${host.classes.laneHeader}${host.scrubStop ? `, ${host.scrubStop}` : ''}`;
  return target.closest(stop) !== null;
}

function onScrollBar(event: ReactPointerEvent<HTMLDivElement>): boolean {
  const element = event.currentTarget;
  const box = element.getBoundingClientRect();
  return (
    event.clientX - box.left > element.clientLeft + element.clientWidth ||
    event.clientY - box.top > element.clientTop + element.clientHeight
  );
}

export function Timeline({ lanes }: Readonly<{ lanes?: readonly string[] }>): JSX.Element {
  const host = timelineHost();
  const { view, moves, classes, Rows, RulerArt, Overlay } = host;
  const shows = (lane: string): CSSProperties | undefined => (!lanes || lanes.includes(lane) ? undefined : HIDDEN_ROW);
  const px = view.use((state) => state.pxPerSecond);
  const viewRef = useRef<HTMLDivElement>(null);
  const desktop = !host.usePhone();
  host.useBody(viewRef, desktop);
  const playLineRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  useFillBelow(viewRef, innerRef, belowRef);
  useClipDrag(viewRef);
  useRowDrag(viewRef);
  const scrub = useRef<{ snapper: PlayLineSnapper } | null>(null);
  const touchScrub = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const anchorRef = useRef<{ seconds: number; offsetX: number } | null>(null);
  const touchesRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchBaseRef = useRef<{ dist: number; px: number } | null>(null);
  useViewWidth(viewRef);
  usePlayLine(playLineRef);
  usePlayFollow(viewRef);
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const el = viewRef.current;
    anchorRef.current = null;
    if (anchor && el) el.scrollLeft = LANE_HEADER_PX + anchor.seconds * px - anchor.offsetX;
  }, [px]);
  useEffect(
    () =>
      provideTimelineSecondsAt((clientX) => {
        const box = viewRef.current?.querySelector(`.${classes.track}`)?.getBoundingClientRect();
        if (!box) return null;
        return Math.max(0, (clientX - box.left) / view.get().pxPerSecond);
      }),
    [classes, view],
  );

  const endS = host.useEndSeconds();
  const edgeTargets = host.useEdgeTargets();
  const snapTargets = (): readonly number[] => [...edgeTargets, ...snapTargetsMs(null).map((ms) => ms / MS_PER_SECOND)];
  useEffect(() => provideSnapGuide((atS) => showGuide(atS)));
  const showGuide = (atS: number | null): void => {
    const guide = guideRef.current;
    if (!guide) return;
    guide.style.display = atS === null ? 'none' : '';
    if (atS !== null) guide.style.transform = `translateX(${LANE_HEADER_PX + atS * view.get().pxPerSecond}px)`;
  };

  const secondsAt = (clientX: number): number | null => {
    const box = viewRef.current?.querySelector(`.${classes.track}`)?.getBoundingClientRect();
    return box ? (clientX - box.left) / view.get().pxPerSecond : null;
  };

  const scrubTo = (clientX: number): void => {
    const now = scrub.current;
    if (!now) return;
    const seconds = secondsAt(clientX);
    if (seconds !== null) moves.seekToFrame(now.snapper.at(seconds));
  };

  const marqueePress = useRef<MarqueePress | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<Box | null>(null);
  useMarqueePicks(viewRef);
  const marqueeMove = (event: ReactPointerEvent<HTMLDivElement>): boolean => {
    const press = marqueePress.current;
    if (!press || press.pointerId !== event.pointerId) return false;
    if (!press.active && Math.hypot(event.clientX - press.x, event.clientY - press.y) < MARQUEE_START_PX) return true;
    if (!press.active) {
      press.active = true;
      press.before = press.add ? (host.marquee?.items() ?? []) : [];
      view.patch({ playing: false, pick: null });
      if (!press.add) host.edits.deselect?.();
    }
    const box = boxOf(press, event.clientX, event.clientY);
    const root = viewRef.current;
    if (root) host.marquee?.set(boxSelection(press.before, itemsInBox(root, box)));
    setMarqueeBox(box);
    return true;
  };
  const marqueeUp = (event: { readonly type: string; readonly pointerId?: number; readonly clientX?: number }): boolean => {
    const press = marqueePress.current;
    if (!press || (event.pointerId !== undefined && press.pointerId !== event.pointerId)) return false;
    marqueePress.current = null;
    setMarqueeBox(null);
    if (press.active || event.type === 'pointercancel') return true;
    // A plain click on empty track space: the selection ends and the play line moves there, as before.
    host.marquee?.clear();
    view.patch({ playing: false, pick: null });
    host.edits.deselect?.();
    const seconds = secondsAt(event.clientX ?? press.x);
    if (seconds !== null) moves.seekToFrame(playLineSnapper(edgeTargets.map((each) => each * MS_PER_SECOND)).at(seconds));
    return true;
  };

  const startScrub = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.currentTarget.setPointerCapture(event.pointerId);
    view.patch({ playing: false, pick: null });
    host.edits.deselect?.();
    const snapper = playLineSnapper(edgeTargets.map((seconds) => seconds * MS_PER_SECOND));
    const seconds = secondsAt(event.clientX);
    if (seconds !== null) moves.seekToFrame(snapper.at(seconds));
    scrub.current = { snapper };
  };
  const phoneDrag = usePhoneTouchDrag(viewRef, {
    trackLeft: () => viewRef.current?.querySelector(`.${classes.track}`)?.getBoundingClientRect().left ?? null,
    pxPerSecond: () => view.get().pxPerSecond,
    beginScrub: () => {
      view.patch({ playing: false, pick: null });
      host.edits.deselect?.();
    },
    seek: (seconds) => moves.seekToFrame(seconds),
    tap: (seconds) => {
      host.edits.deselect?.();
      moves.seekToFrame(seconds);
    },
  });
  const phoneTouch = (event: ReactPointerEvent<HTMLDivElement>): boolean => touchDragPath(event.pointerType, !desktop) === 'axis-lock';

  const scrubDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.button > 0 || ownsItsDrag(host, event) || onScrollBar(event)) return;
    if (phoneTouch(event)) {
      if (touchesRef.current.size > 1) return;
      const onRuler = (event.target as Element).closest(ON_RULER) !== null;
      if (phoneDrag.down(event.pointerId, event.clientX, event.clientY, onRuler)) event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const onRuler = (event.target as Element).closest(ON_RULER) !== null;
    if (host.marquee && desktop && event.pointerType !== 'touch' && !onRuler) {
      event.currentTarget.setPointerCapture(event.pointerId);
      marqueePress.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        add: event.shiftKey,
        active: false,
        before: [],
      };
      return;
    }
    if (event.pointerType !== 'touch' || (touchesRef.current.size < 2 && onRuler)) {
      startScrub(event);
      return;
    }
    touchScrub.current =
      touchesRef.current.size > 1
        ? null
        : {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
          };
  };
  const scrubMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (marqueeMove(event)) return;
    if (phoneTouch(event)) {
      if (touchesRef.current.size >= 2) phoneDrag.drop();
      else phoneDrag.move(event.pointerId, event.clientX, event.clientY);
      return;
    }
    if (event.pointerType === 'touch' && touchesRef.current.size >= 2) {
      touchScrub.current = null;
      return;
    }
    const pending = touchScrub.current;
    if (pending && pending.pointerId === event.pointerId) {
      const dx = Math.abs(event.clientX - pending.startX);
      const dy = Math.abs(event.clientY - pending.startY);
      if (dy > TOUCH_AXIS_LOCK_PX && dy >= dx) touchScrub.current = null;
      else if (dx > TOUCH_AXIS_LOCK_PX) {
        touchScrub.current = null;
        startScrub(event);
      }
      return;
    }
    scrubTo(event.clientX);
  };
  const scrubUp = (event?: { readonly type: string; readonly pointerId?: number; readonly clientX?: number }): void => {
    if (event && marqueeUp(event)) return;
    if (event?.pointerId !== undefined && phoneDrag.up(event.pointerId, event.type !== 'pointercancel')) return;
    const tapped = touchScrub.current;
    touchScrub.current = null;
    if (tapped && event?.type !== 'pointercancel') {
      host.edits.deselect?.();
      const seconds = secondsAt(tapped.startX);
      if (seconds !== null) moves.seekToFrame(seconds);
    }
    scrub.current?.snapper.end();
    scrub.current = null;
  };

  const zoomAround = (factor: number, clientX: number): void => {
    const el = viewRef.current;
    const seconds = secondsAt(clientX);
    if (el && seconds !== null)
      anchorRef.current = {
        seconds,
        offsetX: clientX - el.getBoundingClientRect().left,
      };
    moves.zoomBy(factor);
  };

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return undefined;
    const onWheel = (event: WheelEvent): void => {
      if (event.ctrlKey || event.altKey || event.metaKey) {
        event.preventDefault();
        zoomAround(event.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP, event.clientX);
        return;
      }
      if (event.shiftKey && el.scrollWidth > el.clientWidth) {
        event.preventDefault();
        el.scrollLeft += Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onTimelinePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'touch') return;
    touchesRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (touchesRef.current.size === 2) {
      const [a, b] = [...touchesRef.current.values()];
      pinchBaseRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), px };
    }
  };

  const onTimelinePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'touch' || !touchesRef.current.has(event.pointerId)) return;
    touchesRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const base = pinchBaseRef.current;
    if (touchesRef.current.size === 2 && base && base.dist > PINCH_LEAST_PX) {
      const [a, b] = [...touchesRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const ratio = dist / base.dist;
      zoomAround((base.px * ratio) / view.get().pxPerSecond, (a.x + b.x) / 2);
    }
  };

  const onTimelinePointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType !== 'touch') return;
    touchesRef.current.delete(event.pointerId);
    if (touchesRef.current.size < 2) pinchBaseRef.current = null;
  };

  return (
    <div
      className={classes.timeline}
      ref={viewRef}
      data-testid={TIMELINE_TEST_ID}
      style={desktop ? undefined : PHONE_ROOT}
      tabIndex={-1}
      onPointerDownCapture={onTimelinePointerDown}
      onPointerMoveCapture={onTimelinePointerMove}
      onPointerUpCapture={onTimelinePointerUp}
      onPointerCancelCapture={onTimelinePointerUp}
      onPointerDown={scrubDown}
      onPointerMove={scrubMove}
      onPointerUp={scrubUp}
      onPointerCancel={scrubUp}
    >
      <div ref={innerRef} className={classes.timelineInner} style={{ width: LANE_HEADER_PX + endS * px }}>
        <div className={classes.row}>
          <div className={classes.laneHeader} />
          <div className={classes.track} data-testid={RULER_TEST_ID}>
            <Ruler seconds={Math.ceil(endS)} px={px} />
            {RulerArt && <RulerArt px={px} />}
          </div>
        </div>
        <Rows px={px} desktop={desktop} shows={shows} snapTargets={snapTargets} showGuide={showGuide} />
        <BeatLines offsetPx={LANE_HEADER_PX} />
        <div ref={guideRef} className={classes.snapGuide} style={{ left: 0, display: 'none' }} data-testid="animate-snap-guide" />
        <div ref={playLineRef} className={classes.playLine} style={{ left: 0 }} data-testid="animate-play-line" />
      </div>
      <div ref={belowRef} style={BELOW_TRACKS} data-testid="timeline-below-tracks" aria-hidden="true" />
      {marqueeBox && (
        <div
          aria-hidden="true"
          data-testid="timeline-marquee"
          style={{
            position: 'fixed',
            left: marqueeBox.left,
            top: marqueeBox.top,
            width: marqueeBox.right - marqueeBox.left,
            height: marqueeBox.bottom - marqueeBox.top,
            border: '1px solid #4ea1ff',
            background: 'rgba(78, 161, 255, 0.12)',
            pointerEvents: 'none',
            zIndex: 5,
          }}
        />
      )}
      {Overlay && <Overlay rootRef={viewRef} />}
    </div>
  );
}
