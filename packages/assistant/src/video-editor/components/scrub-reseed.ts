import { useCallback, useEffect, useRef, useState } from 'react';
import { afterFrames } from './frame-loop';

const RESEED_FRAMES = 8;

export interface ScrubReseed {
  reseed: number;
  onScrubStart: (target: string) => void;
  onScrubEnd: () => void;
  onDraggingChange: (dragging: boolean) => void;
}

// keep: measured and rejected: Reseeds on frames rather than in onScrubEnd: the engine's settle gain is 40*dt with dt capped at 50 ms — exactly 2, a reflection that never settles on a slow box (measured).
export function useScrubReseed(frames: number = RESEED_FRAMES): ScrubReseed {
  const [reseed, setReseed] = useState(0);
  const rolled = useRef(false);
  const settled = useRef(true);
  const pending = useRef<(() => void) | null>(null);

  const cancel = useCallback(() => {
    if (pending.current === null) return;
    pending.current();
    pending.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const finish = useCallback(() => {
    cancel();
    settled.current = true;
    rolled.current = false;
    setReseed((n) => n + 1);
  }, [cancel]);

  const onScrubStart = useCallback(
    (target: string) => {
      cancel();
      rolled.current = target === 'roller';
      settled.current = !rolled.current;
    },
    [cancel]
  );

  const onScrubEnd = useCallback(() => {
    if (!rolled.current || settled.current) {
      cancel();
      rolled.current = false;
      return;
    }
    finish();
  }, [cancel, finish]);

  const onDraggingChange = useCallback(
    (dragging: boolean) => {
      if (dragging || !rolled.current || settled.current) return;
      cancel();
      // keep: does nothing: Counted on the one owned frame loop; a settle before the count ends is a no-op.
      pending.current = afterFrames(frames, () => {
        pending.current = null;
        if (settled.current) return;
        finish();
      });
    },
    [cancel, finish, frames]
  );

  return { reseed, onScrubStart, onScrubEnd, onDraggingChange };
}
