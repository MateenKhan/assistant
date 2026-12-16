import { useEffect } from 'react';
import { onOtherToolRequest, onTextToolsRequest } from '../text-tools-request';

const RELEASE_EVENTS = ['pointerup', 'pointercancel'] as const;

export function useRequestedToolSheet(open: (toolId: string) => void): void {
  useEffect(() => {
    let waiting: AbortController | null = null;
    const stopOthers = onOtherToolRequest(open);
    const stopText = onTextToolsRequest((kind, moment) => {
      waiting?.abort();
      waiting = null;
      if (moment === 'now') {
        open(kind);
        return;
      }
      const held = new AbortController();
      waiting = held;
      const released = (): void => {
        held.abort();
        open(kind);
      };
      for (const name of RELEASE_EVENTS) window.addEventListener(name, released, { signal: held.signal });
    });
    return () => {
      waiting?.abort();
      stopOthers();
      stopText();
    };
  }, [open]);
}
