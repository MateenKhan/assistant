import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useRef, useState } from 'react';

export type PlanBox = {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
};

const MAX_ZOOM = 8;
const TAP_SLOP_PX = 8;

type Size = { readonly w: number; readonly h: number };
type Centre = { readonly x: number; readonly z: number };
type Pinch = {
  readonly dist: number;
  readonly scale: number;
  readonly anchor: Centre;
};

function fitToAspect(base: PlanBox, size: Size): PlanBox {
  if (size.w <= 0 || size.h <= 0) return base;
  const aspect = size.w / size.h;
  if (base.w / base.d < aspect) {
    const w = base.d * aspect;
    return { x: base.x - (w - base.w) / 2, z: base.z, w, d: base.d };
  }
  const d = base.w / aspect;
  return { x: base.x, z: base.z - (d - base.d) / 2, w: base.w, d };
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

export function usePlanZoom(
  base: PlanBox,
  host: RefObject<HTMLElement>,
  onTap: (clientX: number, clientY: number) => void,
): {
  readonly view: PlanBox;
  readonly pxPerUnit: number;
  readonly reset: () => void;
  readonly zoomed: boolean;
  readonly handlers: {
    onPointerDown: (event: ReactPointerEvent<SVGSVGElement>) => void;
    onPointerMove: (event: ReactPointerEvent<SVGSVGElement>) => void;
    onPointerUp: (event: ReactPointerEvent<SVGSVGElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<SVGSVGElement>) => void;
  };
} {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [scale, setScale] = useState(1);
  const [centre, setCentre] = useState<Centre | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<Pinch | null>(null);
  const travelled = useRef(0);
  const gestured = useRef(false);
  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const read = (): void => setSize({ w: element.clientWidth, h: element.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [host]);
  const fitted = fitToAspect(base, size);
  const fittedCentre = {
    x: fitted.x + fitted.w / 2,
    z: fitted.z + fitted.d / 2,
  };
  const at = centre ?? fittedCentre;
  const w = fitted.w / scale;
  const d = fitted.d / scale;
  const view: PlanBox = { x: at.x - w / 2, z: at.z - d / 2, w, d };
  const pxPerUnit = size.w > 0 ? size.w / w : 1;
  const keepInside = (next: Centre, nextScale: number): Centre => {
    const halfW = fitted.w / nextScale / 2;
    const halfD = fitted.d / nextScale / 2;
    return {
      x: clamp(next.x, fitted.x + halfW, fitted.x + fitted.w - halfW),
      z: clamp(next.z, fitted.z + halfD, fitted.z + fitted.d - halfD),
    };
  };
  const planAt = (clientX: number, clientY: number): Centre => {
    const box = host.current?.getBoundingClientRect();
    if (!box) return at;
    return {
      x: view.x + (clientX - box.left) / pxPerUnit,
      z: view.z + (clientY - box.top) / pxPerUnit,
    };
  };
  const startPinch = (): void => {
    const [a, b] = [...pointers.current.values()];
    pinch.current = {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      scale,
      anchor: planAt((a.x + b.x) / 2, (a.y + b.y) / 2),
    };
    gestured.current = true;
  };
  const release = (event: ReactPointerEvent<SVGSVGElement>): void => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  return {
    view,
    pxPerUnit,
    zoomed: scale > 1,
    reset: () => {
      setScale(1);
      setCentre(null);
    },
    handlers: {
      onPointerDown: (event) => {
        pointers.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        event.currentTarget.setPointerCapture(event.pointerId);
        if (pointers.current.size === 1) {
          travelled.current = 0;
          gestured.current = false;
        }
        if (pointers.current.size === 2) startPinch();
      },
      onPointerMove: (event) => {
        const last = pointers.current.get(event.pointerId);
        if (!last) return;
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        pointers.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        const now = pinch.current;
        if (now && pointers.current.size === 2) {
          const [a, b] = [...pointers.current.values()];
          const nextScale = clamp((now.scale * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, now.dist), 1, MAX_ZOOM);
          const box = host.current?.getBoundingClientRect();
          if (!box) return;
          const ppu = size.w / (fitted.w / nextScale);
          const midX = (a.x + b.x) / 2 - box.left;
          const midY = (a.y + b.y) / 2 - box.top;
          const left = now.anchor.x - midX / ppu;
          const top = now.anchor.z - midY / ppu;
          setScale(nextScale);
          setCentre(
            keepInside(
              {
                x: left + fitted.w / nextScale / 2,
                z: top + fitted.d / nextScale / 2,
              },
              nextScale,
            ),
          );
          return;
        }
        travelled.current += Math.hypot(dx, dy);
        if (travelled.current <= TAP_SLOP_PX || scale <= 1) return;
        gestured.current = true;
        setCentre(keepInside({ x: at.x - dx / pxPerUnit, z: at.z - dy / pxPerUnit }, scale));
      },
      onPointerUp: (event) => {
        const single = pointers.current.size === 1;
        release(event);
        if (single && !gestured.current && travelled.current <= TAP_SLOP_PX) onTap(event.clientX, event.clientY);
      },
      onPointerCancel: release,
    },
  };
}
