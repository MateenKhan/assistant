import { type PointerEvent as ReactPointerEvent, Suspense, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { IconButton } from '../../components/IconButton';
import { hueColour, hueStyle } from '../../components/icon-hue';
import { IconClose } from '../../components/EditorIcons';
import { SheetCloseProvider } from '../../components/sheet-close';
import { useCardDrag } from '../../packages/video-editor';
import { playSeconds } from '../animate-store';
import type { AnimateToolRow } from '../tools/animate-tool-row';
import styles from './animate-phone.module.css';
import { layerTarget } from '../../mount/editor-root';

const SWIPE_CLOSE_PX = 72;
const SHEET_FAILED_LINE = 'This tool could not open. Close it and try again.';

function useSwipeDown(onClose: () => void): {
  readonly offset: number;
  readonly handlers: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
  };
} {
  const start = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  const end = (): void => {
    const pulled = offset;
    start.current = null;
    setOffset(0);
    if (pulled > SWIPE_CLOSE_PX) onClose();
  };
  return {
    offset,
    handlers: {
      onPointerDown: (event) => {
        if ((event.target as HTMLElement).closest('button')) return;
        start.current = event.clientY;
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event) => {
        if (start.current === null) return;
        setOffset(Math.max(0, event.clientY - start.current));
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

export function PhoneToolSheet({ row, onClose }: Readonly<{ row: AnimateToolRow; onClose: () => void }>): JSX.Element {
  const Options = row.options;
  const items = useMemo(() => row.draggables?.() ?? [], [row]);
  const { ghost, pressHandlers, swallowClick } = useCardDrag(onClose);
  const swipe = useSwipeDown(onClose);
  return (
    <>
      <section
        className={styles.sheet}
        data-testid="animate-phone-sheet"
        data-tool={row.id}
        data-lifted={ghost ? 'true' : 'false'}
        aria-label={row.label}
        style={swipe.offset > 0 ? { transform: `translateY(${swipe.offset}px)` } : undefined}
      >
        <header className={styles.sheetHead} data-testid="animate-phone-sheet-head" {...swipe.handlers}>
          <span className={styles.grabber} aria-hidden="true" />
          <span aria-hidden="true" />
          <IconButton icon={IconClose} label={`Close ${row.label}`} testId="animate-phone-sheet-close" tooltip={false} onClick={onClose} />
        </header>
        <div className={styles.sheetBody} style={hueStyle(row.tone)}>
          <ErrorBoundary key={row.id} what={row.label} fallback={<p role="alert">{SHEET_FAILED_LINE}</p>}>
            <SheetCloseProvider value={onClose}>
              <Suspense fallback={null}>
                <Options />
              </Suspense>
            </SheetCloseProvider>
          </ErrorBoundary>
          {items.length > 0 && (
            <div className={styles.cards} data-testid="animate-phone-sheet-items">
              {items.map((item) => {
                const Icon = item.icon ?? row.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.card}
                    data-testid={`animate-phone-item-${item.id}`}
                    aria-label={`Add ${item.name}`}
                    {...pressHandlers(item)}
                    onClick={() => {
                      if (swallowClick()) return;
                      item.placeAt(playSeconds());
                      onClose();
                    }}
                  >
                    <span className={styles.cardIcon} style={hueColour(row.tone)}>
                      <Icon size={22} />
                    </span>
                    <span className={styles.cardName}>{item.name}</span>
                    <span className={styles.cardMeta}>{item.seconds.toFixed(1)} s</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
      {ghost &&
        createPortal(
          <div className={styles.ghost} data-testid="animate-phone-drag-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
            {ghost.item.name}
          </div>,
          document.querySelector('[data-testid="animate-phone"]') ?? layerTarget(),
        )}
    </>
  );
}
