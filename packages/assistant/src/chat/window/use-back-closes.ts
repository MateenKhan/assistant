import { useEffect, useRef } from 'react';

const STATE_KEY = 'assistantWindowOpen';

export function useBackCloses(on: boolean, onClose: (() => void) | undefined): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!on || !close.current || typeof window === 'undefined') return undefined;
    let ours = true;
    window.history.pushState({ ...(window.history.state as object | null), [STATE_KEY]: true }, '');
    const onPop = (): void => {
      if (!ours || (window.history.state as Record<string, unknown> | null)?.[STATE_KEY]) return;
      ours = false;
      close.current?.();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      const state = window.history.state as Record<string, unknown> | null;
      if (ours && state?.[STATE_KEY]) window.history.back();
      ours = false;
    };
  }, [on]);
}
