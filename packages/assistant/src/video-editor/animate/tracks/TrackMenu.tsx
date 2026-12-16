import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './tracks.module.css';
import { layerTarget } from '../../mount/editor-root';

export type TrackMenuItem = {
  readonly id: string;
  readonly label: string;
  readonly run: () => void;
};

const MENU_GAP_PX = 4;

export type MenuPoint = { readonly x: number; readonly y: number };

function boxOf(anchor: HTMLElement | MenuPoint): { left: number; top: number; bottom: number } {
  if (anchor instanceof HTMLElement) return anchor.getBoundingClientRect();
  return { left: anchor.x, top: anchor.y, bottom: anchor.y };
}

export function TrackMenu({
  anchor,
  items,
  testId,
  onClose,
}: Readonly<{
  anchor: HTMLElement | MenuPoint;
  items: readonly TrackMenuItem[];
  testId: string;
  onClose: () => void;
}>): JSX.Element {
  const menu = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const box = boxOf(anchor);
    const height = menu.current?.offsetHeight ?? 0;
    const below = box.bottom + MENU_GAP_PX;
    const top = below + height > window.innerHeight ? box.top - height - MENU_GAP_PX : below;
    setSpot({ left: box.left, top: Math.max(MENU_GAP_PX, top) });
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [anchor]);
  useEffect(() => {
    const outside = (event: PointerEvent): void => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !(anchor instanceof HTMLElement && anchor.contains(target))) onClose();
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key);
    };
  }, [anchor, onClose]);
  return createPortal(
    <div ref={menu} className={styles.menu} role="menu" data-testid={testId} style={{ left: spot.left, top: spot.top }}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          className={styles.menuItem}
          data-testid={`${testId}-${item.id}`}
          onClick={() => {
            onClose();
            item.run();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>,
    layerTarget(),
  );
}
