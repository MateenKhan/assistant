import { useEffect, type RefObject } from 'react';

const ACTIVE_LISTENER = { passive: false } as const;

function holdTouch(event: TouchEvent): void {
  if (event.cancelable) event.preventDefault();
}

export function holdNativeTouch(element: EventTarget, when?: () => boolean): () => void {
  const listener = (when ? (event: TouchEvent) => when() && holdTouch(event) : holdTouch) as EventListener;
  element.addEventListener('touchmove', listener, ACTIVE_LISTENER);
  return () => element.removeEventListener('touchmove', listener);
}

export function useHoldNativeTouch(ref: RefObject<Element>): void {
  useEffect(() => {
    const element = ref.current;
    return element ? holdNativeTouch(element) : undefined;
  }, [ref]);
}
