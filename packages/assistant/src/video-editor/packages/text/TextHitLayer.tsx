import { useEffect, useRef } from 'react';
import type { PlacedText } from './draw-film-text';
import { type Placement, type Size, textKit } from './host-port';
import styles from './text.module.css';
import { textBoxOf } from './text-box';
import { startTextDrag, type TextDrag } from './text-drag';
import { type TextGestureUpdate, textGestures } from './text-gesture-port';
import { clearLivePlacement, showLivePlacement } from './text-live';
import { applyTextFilm, currentTextFilm, selectText, useAnimateText } from './text-store';

const MIN_HIT_PX = 44;
const TWO_FINGERS = 2;
const FRAME_CORNERS = ['cornerNw', 'cornerNe', 'cornerSw', 'cornerSe'] as const;

type Props = {
  readonly placed: readonly PlacedText[];
  readonly frame: Size;
  readonly pixelRatio: number;
};

function pieceIdOf(target: EventTarget | null): string | null {
  return target instanceof HTMLElement ? (target.dataset.pieceId ?? null) : null;
}

function useTextGestureBinding(root: React.RefObject<HTMLDivElement>, placed: React.MutableRefObject<readonly PlacedText[]>): void {
  useEffect(() => {
    const element = root.current;
    const gestures = textGestures();
    if (!element || !gestures) return undefined;
    let pressedId: string | null = null;
    const pressing = new Set<number>();
    let drag: TextDrag | null = null;
    let waitingForTwo = false;
    let live: Placement | null = null;
    let frameRequest = 0;
    const flush = (): void => {
      frameRequest = 0;
      if (drag && live) showLivePlacement(drag.pieceId, live);
    };
    const stopFrame = (): void => {
      if (frameRequest) cancelAnimationFrame(frameRequest);
      frameRequest = 0;
    };
    const finish = (): void => {
      stopFrame();
      drag = null;
      live = null;
      pressedId = null;
      clearLivePlacement();
    };
    const onPress = (event: PointerEvent): void => {
      if (event.button > 0) return;
      if (pressing.size === 0) pressedId = pieceIdOf(event.target);
      pressing.add(event.pointerId);
    };
    const onRelease = (event: PointerEvent): void => {
      pressing.delete(event.pointerId);
    };
    const keepFromPicture = (event: Event): void => event.stopPropagation();
    const keepPinchFromPicture = (event: Event): void => {
      if (event.defaultPrevented) event.stopPropagation();
    };
    const onStart = (update: TextGestureUpdate): void => {
      const pieceId = pressedId ?? useAnimateText.getState().selectedId;
      const target = placed.current.find((text) => text.id === pieceId);
      if (!pieceId || !target) {
        drag = null;
        return;
      }
      if (pressedId) selectText(pressedId);
      waitingForTwo = pressedId === null && update.pointerCount > 0 && update.pointerCount < TWO_FINGERS;
      const rect = element.getBoundingClientRect();
      drag = startTextDrag(pieceId, target.placement, { width: rect.width, height: rect.height }, rect, gestures.apply);
      live = null;
    };
    const onChange = (update: TextGestureUpdate): void => {
      if (!drag) return;
      if (waitingForTwo && update.pointerCount < TWO_FINGERS) return;
      waitingForTwo = false;
      live = drag.placementAfter(update.change);
      if (!frameRequest) frameRequest = requestAnimationFrame(flush);
    };
    const onEnd = (): void => {
      if (drag && live) applyTextFilm(textKit().setTextPlacement(currentTextFilm(), drag.pieceId, live));
      finish();
    };
    const onTap = (): void => {
      selectText(pressedId);
      finish();
    };
    const detach = gestures.bind(element, { onStart, onChange, onEnd, onCancel: finish, onTap });
    element.addEventListener('pointerdown', onPress, true);
    element.addEventListener('pointerup', onRelease, true);
    element.addEventListener('pointercancel', onRelease, true);
    element.addEventListener('lostpointercapture', onRelease, true);
    element.addEventListener('pointerdown', keepFromPicture);
    element.addEventListener('wheel', keepPinchFromPicture);
    return () => {
      detach();
      element.removeEventListener('pointerdown', onPress, true);
      element.removeEventListener('pointerup', onRelease, true);
      element.removeEventListener('pointercancel', onRelease, true);
      element.removeEventListener('lostpointercapture', onRelease, true);
      element.removeEventListener('pointerdown', keepFromPicture);
      element.removeEventListener('wheel', keepPinchFromPicture);
      finish();
    };
  }, [root, placed]);
}

export function TextHitLayer({ placed, frame, pixelRatio }: Props): JSX.Element | null {
  const root = useRef<HTMLDivElement>(null);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const selectedId = useAnimateText((state) => state.selectedId);
  useTextGestureBinding(root, placedRef);
  const catching = placed.some((text) => text.id === selectedId);
  if (!textGestures()) return null;
  return (
    <div
      ref={root}
      className={catching ? `${styles.hitLayer} ${styles.catching}` : styles.hitLayer}
      data-testid="animate-text-hits"
      data-catching={String(catching)}
    >
      {placed.map((text) => {
        const box = textBoxOf(text.placement, text.size, frame);
        const width = box.width / pixelRatio;
        const height = box.height / pixelRatio;
        const hitWidth = Math.max(width, MIN_HIT_PX);
        const hitHeight = Math.max(height, MIN_HIT_PX);
        const left = box.centreX / pixelRatio - hitWidth / 2;
        const top = box.centreY / pixelRatio - hitHeight / 2;
        const selected = text.id === selectedId;
        return (
          <div
            key={text.id}
            className={selected ? `${styles.hit} ${styles.hitSelected}` : styles.hit}
            data-testid="animate-text-hit"
            data-piece-id={text.id}
            data-selected={String(selected)}
            style={{ width: hitWidth, height: hitHeight, transform: `translate(${left}px, ${top}px) rotate(${box.rotation}rad)` }}
          >
            {selected && (
              <span className={styles.hitFrame} data-testid="animate-text-highlight" style={{ width, height }}>
                {FRAME_CORNERS.map((corner) => (
                  <span key={corner} className={`${styles.hitCorner} ${styles[corner]}`} />
                ))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
