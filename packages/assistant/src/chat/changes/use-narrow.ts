import { useEffect, useState, type RefObject } from 'react';
import type { ChangeLayout } from './change-cards-settings';

const FIXED: Readonly<Record<Exclude<ChangeLayout, 'auto'>, boolean>> = { phone: true, desktop: false };

export function useNarrow(target: RefObject<HTMLElement>, layout: ChangeLayout, maxWidthPx: number): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const element = target.current;
    if (layout !== 'auto' || !element || typeof ResizeObserver === 'undefined') return undefined;
    const measure = (): void => setNarrow(element.getBoundingClientRect().width <= maxWidthPx);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [target, layout, maxWidthPx]);
  return layout === 'auto' ? narrow : FIXED[layout];
}
