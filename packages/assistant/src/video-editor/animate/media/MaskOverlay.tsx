import { type PointerEvent as ReactPointerEvent, useRef } from 'react';
import { useVideoClips, type VideoClip } from '../video-clips';
import { clampMaskBox, maskBoxAt, setClipMask, upsertMaskKeyframe } from './mask-model';
import type { BoxSize } from './use-element-size';

type DragMode = 'move' | 'resize';

type DragState = {
  readonly mode: DragMode;
  readonly startX: number;
  readonly startY: number;
  readonly startBox: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
};

function updateStoreClips(fn: (clips: readonly VideoClip[]) => readonly VideoClip[]): void {
  useVideoClips.setState((state) => ({ clips: fn(state.clips) }));
}

export function MaskOverlay({
  clip,
  localS,
  frame,
}: Readonly<{
  clip: VideoClip;
  localS: number;
  frame: BoxSize;
}>): JSX.Element | null {
  const selectedId = useVideoClips((state) => state.selectedId);
  const drag = useRef<DragState | null>(null);
  const mask = clip.mask;
  if (!mask || clip.id !== selectedId || frame.width <= 0 || frame.height <= 0) return null;
  const box = maskBoxAt(mask, localS);

  const startDrag = (mode: DragMode) => (event: ReactPointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { mode, startX: event.clientX, startY: event.clientY, startBox: box };
  };

  const onMove = (event: ReactPointerEvent<HTMLElement>): void => {
    const active = drag.current;
    if (!active) return;
    event.stopPropagation();
    const dx = (event.clientX - active.startX) / frame.width;
    const dy = (event.clientY - active.startY) / frame.height;
    const nextBox =
      active.mode === 'move'
        ? clampMaskBox({ ...active.startBox, x: active.startBox.x + dx, y: active.startBox.y + dy })
        : clampMaskBox({ ...active.startBox, width: active.startBox.width + dx, height: active.startBox.height + dy });
    setClipMask(
      clip,
      (current) => {
        if (!current) return undefined;
        if (current.keyframes && current.keyframes.length > 0) return upsertMaskKeyframe(current, localS, nextBox);
        return { ...current, ...nextBox };
      },
      updateStoreClips,
    );
  };

  const onUp = (event: ReactPointerEvent<HTMLElement>): void => {
    if (!drag.current) return;
    event.stopPropagation();
    drag.current = null;
  };

  return (
    <div
      data-testid="animate-mask-overlay"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 4,
      }}
    >
      <div
        data-testid="animate-mask-move"
        onPointerDown={startDrag('move')}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{
          position: 'absolute',
          left: `${box.x * 100}%`,
          top: `${box.y * 100}%`,
          width: `${box.width * 100}%`,
          height: `${box.height * 100}%`,
          border: '2px dashed #38bdf8',
          borderRadius: mask.shape === 'ellipse' ? '50%' : '4px',
          boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.5)',
          cursor: 'move',
          pointerEvents: 'auto',
          touchAction: 'none',
          boxSizing: 'border-box',
        }}
      >
        <div
          data-testid="animate-mask-resize"
          onPointerDown={startDrag('resize')}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{
            position: 'absolute',
            right: -12,
            bottom: -12,
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: '#38bdf8',
            border: '2px solid #0f172a',
            cursor: 'nwse-resize',
            pointerEvents: 'auto',
            touchAction: 'none',
          }}
        />
      </div>
    </div>
  );
}
