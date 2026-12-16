import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export type StickToBottom = {
  readonly scroller: RefObject<HTMLDivElement>;
  readonly content: RefObject<HTMLDivElement>;
  readonly away: boolean;
  readonly unseen: number;
  readonly onScroll: () => void;
  readonly toBottom: () => void;
};

export function useStickToBottom(count: number, slackPx: number, change: unknown): StickToBottom {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  const lastTop = useRef(0);
  const latestCount = useRef(count);
  const seenCount = useRef(count);
  const [away, setAway] = useState(false);
  const [unseen, setUnseen] = useState(0);

  const pinToBottom = useCallback((element: HTMLDivElement): void => {
    element.scrollTop = element.scrollHeight;
    lastTop.current = element.scrollTop;
    stuck.current = true;
    seenCount.current = latestCount.current;
  }, []);

  const toBottom = useCallback((): void => {
    if (scroller.current) pinToBottom(scroller.current);
    setAway(false);
    setUnseen(0);
  }, [pinToBottom]);

  const onScroll = useCallback((): void => {
    const element = scroller.current;
    if (!element) return;
    const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight <= slackPx;
    const movedUp = element.scrollTop < lastTop.current;
    lastTop.current = element.scrollTop;
    if (atBottom) {
      stuck.current = true;
      seenCount.current = latestCount.current;
      setAway(false);
      setUnseen(0);
    } else if (movedUp) {
      stuck.current = false;
      setAway(true);
    }
  }, [slackPx]);

  useLayoutEffect(() => {
    latestCount.current = count;
    const element = scroller.current;
    if (!element) return;
    if (stuck.current) {
      pinToBottom(element);
      return;
    }
    setUnseen(Math.max(0, count - seenCount.current));
  }, [count, change, pinToBottom]);

  useLayoutEffect(() => {
    const element = scroller.current;
    const inner = content.current;
    if (!element || !inner || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (stuck.current) pinToBottom(element);
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, [pinToBottom]);

  return { scroller, content, away, unseen, onScroll, toBottom };
}
