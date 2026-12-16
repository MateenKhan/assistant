import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import styles from '../styles/app.module.css';

const RIPPLE_LIFE_MS = 700;

type Dot = { id: number; x: number; y: number; size: number };

let nextId = 0;

export function useRipple(): {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  layer: JSX.Element;
} {
  const [dots, setDots] = useState<readonly Dot[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const drop = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setDots((current) => current.filter((dot) => dot.id !== id));
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const host = event.currentTarget;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const reach = Math.max(
        Math.hypot(x, y),
        Math.hypot(rect.width - x, y),
        Math.hypot(x, rect.height - y),
        Math.hypot(rect.width - x, rect.height - y)
      );
      const id = (nextId += 1);
      setDots((current) => [...current, { id, x, y, size: Math.ceil(reach * 2) }]);
      timers.current.set(
        id,
        setTimeout(() => drop(id), RIPPLE_LIFE_MS)
      );
    },
    [drop]
  );

  const layer = (
    <span className={styles.rippleLayer} aria-hidden="true" data-ripples={dots.length}>
      {dots.map((dot) => (
        <span
          key={dot.id}
          className={styles.rippleDot}
          style={{ left: dot.x, top: dot.y, width: dot.size, height: dot.size }}
          onAnimationEnd={() => drop(dot.id)}
        />
      ))}
    </span>
  );

  return { onPointerDown, layer };
}
