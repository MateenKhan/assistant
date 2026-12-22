import { useEffect, useRef } from 'react';

const STATE_KEY = 'assistantWindowOpen';

let leaving: ReturnType<typeof setTimeout> | undefined;

export function useBackCloses(on: boolean, onClose: (() => void) | undefined): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!on || !close.current || typeof window === 'undefined') return undefined;
    let ours = true;
    if (leaving === undefined) {
      window.history.pushState({ ...(window.history.state as object | null), [STATE_KEY]: true }, '');
    } else {
      clearTimeout(leaving);
      leaving = undefined;
    }
    const onPop = (): void => {
      if (!ours) return;
      ours = false;
      close.current?.();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      const state = window.history.state as Record<string, unknown> | null;
      if (ours && state?.[STATE_KEY]) {
        leaving = setTimeout(() => {
          leaving = undefined;
          window.history.back();
        }, 0);
      }
      ours = false;
    };
  }, [on]);
}
