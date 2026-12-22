import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { widthKind, type WindowSettings, type WindowWidth } from './window-settings';

export type WindowMeasure = {
  readonly root: RefObject<HTMLDivElement>;
  readonly width: WindowWidth;
  readonly fullScreen: boolean;
};

function screenIsPhone(belowPx: number): boolean {
  return typeof window !== 'undefined' && window.innerWidth < belowPx;
}

export function useWindowWidth(settings: Pick<WindowSettings, 'phoneBelowPx' | 'tabsFromPx' | 'fullScreenOnPhone'>): WindowMeasure {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<WindowWidth>('wide');
  const [fullScreen, setFullScreen] = useState(() => settings.fullScreenOnPhone && screenIsPhone(settings.phoneBelowPx));
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const measure = (): void => {
      setWidth(widthKind(element.clientWidth, window.innerWidth, settings));
      setFullScreen(settings.fullScreenOnPhone && screenIsPhone(settings.phoneBelowPx));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [settings.phoneBelowPx, settings.tabsFromPx, settings.fullScreenOnPhone]);
  return { root, width, fullScreen };
}

export function useKeyboardSafeHeight(root: RefObject<HTMLElement>, on: boolean): void {
  useLayoutEffect(() => {
    const element = root.current;
    const viewport = typeof window === 'undefined' ? null : window.visualViewport;
    if (!on || !element || !viewport) return undefined;
    const fit = (): void => {
      element.style.setProperty('--assistant-window-viewport-height', `${viewport.height}px`);
      element.style.setProperty('--assistant-window-viewport-top', `${viewport.offsetTop}px`);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      element.style.removeProperty('--assistant-window-viewport-height');
      element.style.removeProperty('--assistant-window-viewport-top');
    };
  }, [root, on]);
}
