import { useEffect, useRef, useState } from 'react';
import type { TextItem } from './host-port';
import styles from './motion-picker.module.css';
import { paintTileAt, paintTileStill, queueStill } from './quick-tile-painter';

type Props = {
  readonly item: TextItem;
  readonly name: string;
  readonly testId: string;
  readonly chosen: boolean;
  readonly onChoose: () => void;
};

function useSeen(element: React.RefObject<HTMLElement>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = element.current;
    if (!node || seen) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [element, seen]);
  return seen;
}

export function QuickMotionTile({ item, name, testId, chosen, onChoose }: Readonly<Props>): JSX.Element {
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useSeen(button);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const node = canvas.current;
    if (!node || !seen) return undefined;
    if (!playing) return queueStill({ canvas: node, item });
    const target = { canvas: node, item };
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      paintTileAt(target, now - startedAt);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      paintTileStill(target);
    };
  }, [item, seen, playing]);
  return (
    <button
      ref={button}
      type="button"
      className={styles.tile}
      aria-pressed={chosen}
      data-testid={testId}
      data-painted={seen ? 'true' : 'false'}
      onClick={onChoose}
      onPointerEnter={() => setPlaying(true)}
      onPointerLeave={() => setPlaying(false)}
      onFocus={() => setPlaying(true)}
      onBlur={() => setPlaying(false)}
    >
      <span className={styles.preview}>
        <canvas ref={canvas} className={styles.sample} aria-hidden="true" />
      </span>
      <span className={styles.tileName}>{name}</span>
    </button>
  );
}
