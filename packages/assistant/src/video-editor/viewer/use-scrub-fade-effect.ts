import { useCallback, useEffect, useRef, useState } from 'react';
import {
  scrubFadeReducer,
  INITIAL_SCRUB_FADE_STATE,
  type ScrubFadeState,
  type ScrubFadeTarget,
} from './scrub-fade';
import { isScrubFading, useChromeStore } from './chrome-store';
import { FOCUS_ARROW_HOLD_MS } from './focus-mode';
import { useFocusAnchor } from './use-focus-anchor';
import { armPreview, disarmPreview } from './preview-session';

function useScrubFadeDomSync(): void {
  const active = useChromeStore(isScrubFading);
  useEffect(() => {
    document.documentElement.dataset.scrubFade = active ? 'true' : 'false';
  }, [active]);
}

export interface ScrubFadeHandlers {
  fading: boolean;
  anchored: boolean;
  previewId: string;
  onScrubStart: (target: ScrubFadeTarget) => void;
  onScrub: (dy: number) => void;
  onScrubEnd: () => void;
}

export function useScrubFade(): ScrubFadeHandlers {
  useScrubFadeDomSync();
  const bump = useChromeStore((s) => s.bumpScrubFading);
  const stateRef = useRef<ScrubFadeState>(INITIAL_SCRUB_FADE_STATE);
  const [fading, setFading] = useState(false);
  const [arrowHeld, setArrowHeld] = useState(false);
  const arrowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contributedRef = useRef(false);
  const anchor = useFocusAnchor(fading || arrowHeld);
  const previewId = anchor.id;

  const dropArrow = useCallback(() => {
    if (arrowTimer.current !== null) {
      clearTimeout(arrowTimer.current);
      arrowTimer.current = null;
    }
    setArrowHeld(false);
  }, []);

  const publish = useCallback(
    (next: ScrubFadeState) => {
      const was = stateRef.current.fading;
      stateRef.current = next;
      if (next.fading === was) return;
      setFading(next.fading);
      if (next.fading) {
        bump(1);
        contributedRef.current = true;
      } else if (contributedRef.current) {
        bump(-1);
        contributedRef.current = false;
      }
    },
    [bump]
  );

  const onScrubStart = useCallback(
    (target: ScrubFadeTarget) => {
      dropArrow();
      armPreview(previewId);
      if (target === 'arrow-up' || target === 'arrow-down') {
        arrowTimer.current = setTimeout(() => {
          arrowTimer.current = null;
          setArrowHeld(true);
        }, FOCUS_ARROW_HOLD_MS);
      }
      publish(scrubFadeReducer(stateRef.current, { type: 'scrubStart', target }));
    },
    [publish, dropArrow, previewId]
  );
  const onScrub = useCallback(
    (dy: number) => publish(scrubFadeReducer(stateRef.current, { type: 'scrubProgress', dy })),
    [publish]
  );
  const onScrubEnd = useCallback(() => {
    dropArrow();
    disarmPreview(previewId);
    publish(scrubFadeReducer(stateRef.current, { type: 'scrubEnd' }));
  }, [publish, dropArrow, previewId]);
  const interrupt = useCallback(() => {
    dropArrow();
    publish(scrubFadeReducer(stateRef.current, { type: 'interrupt' }));
  }, [publish, dropArrow]);

  useEffect(() => {
    const onVisibilityChange = (): void => {
      if (document.visibilityState !== 'visible') interrupt();
    };
    const onBlur = (): void => interrupt();
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') interrupt();
    };
    /* keep: does nothing: Inert while the vendor behaves. Measured 2026-09-06: its onScrubEnd never fires when its settle loop fails to converge under slow frames, and the fade stayed at 5% forever. */
    const onPointerUp = (): void => interrupt();
    const onPointerCancel = (): void => interrupt();
    const onLostPointerCapture = (): void => interrupt();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerCancel, true);
    window.addEventListener('lostpointercapture', onLostPointerCapture, true);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerCancel, true);
      window.removeEventListener('lostpointercapture', onLostPointerCapture, true);
      if (contributedRef.current) {
        bump(-1);
        contributedRef.current = false;
      }
      if (arrowTimer.current !== null) clearTimeout(arrowTimer.current);
    };
  }, [interrupt, bump]);

  return { fading, anchored: anchor.anchored, previewId, onScrubStart, onScrub, onScrubEnd };
}

export function scrubAnchorAttributes(handlers: ScrubFadeHandlers): Record<string, string | undefined> {
  return {
    'data-scrub-active': handlers.fading ? 'true' : undefined,
    'data-focus-anchor': handlers.anchored ? 'true' : undefined,
    'data-preview-id': handlers.previewId,
  };
}
