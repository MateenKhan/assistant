import { type RefCallback, useCallback, useEffect, useState } from 'react';

export type BoxSize = { readonly width: number; readonly height: number };

const NO_SIZE: BoxSize = { width: 0, height: 0 };

/**
 * The element's size, kept up to date. A callback ref, so it measures whenever the element appears: the picture frame
 * is only drawn once the film has a clip, after the editor has opened.
 */
export function useElementSize<T extends HTMLElement>(): readonly [RefCallback<T>, BoxSize] {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState<BoxSize>(NO_SIZE);
  const ref = useCallback((node: T | null) => setElement(node), []);
  useEffect(() => {
    if (!element) return undefined;
    const measure = (): void => {
      const { width, height } = element.getBoundingClientRect();
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [ref, size];
}
