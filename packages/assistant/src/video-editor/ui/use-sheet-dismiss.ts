import { useEffect, useRef } from 'react';

let sheets = 0;
let pendingBack: Promise<void> | null = null;

function goBack(): void {
  pendingBack = new Promise((resolve) => {
    const done = () => {
      window.removeEventListener('popstate', done);
      window.clearTimeout(timer);
      pendingBack = null;
      resolve();
    };
    const timer = window.setTimeout(done, 1000);
    window.addEventListener('popstate', done);
    window.history.back();
  });
}

export function useSheetDismiss(active: boolean, close: () => void, returnFocusTo: () => HTMLElement | null): void {
  const closeRef = useRef(close);
  const focusRef = useRef(returnFocusTo);
  closeRef.current = close;
  focusRef.current = returnFocusTo;

  useEffect(() => {
    if (!active) return;
    sheets += 1;
    const token = `sp-sheet-${sheets}`;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    let live = true;
    let pushed = false;
    let popped = false;
    const onPop = () => {
      if (window.history.state?.spSheet === token) return;
      popped = true;
      closeRef.current();
    };
    const push = () => {
      if (!live) return;
      window.history.pushState({ ...window.history.state, spSheet: token }, '', window.location.href);
      pushed = true;
      window.addEventListener('popstate', onPop);
    };
    if (pendingBack) void pendingBack.then(push);
    else push();
    return () => {
      live = false;
      window.removeEventListener('popstate', onPop);
      root.style.overflow = overflow;
      if (pushed && !popped && window.history.state?.spSheet === token) goBack();
      const back = focusRef.current();
      if (back?.isConnected && back.tagName !== 'INPUT') back.focus({ preventScroll: true });
    };
  }, [active]);
}
