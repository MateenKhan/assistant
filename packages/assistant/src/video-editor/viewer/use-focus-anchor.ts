import { useEffect, useId, useState } from 'react';
import { FOCUS_ANCHOR_SETTLE_MS } from './focus-mode';
import { beginPreview, endPreview, usePreviewStore, type PreviewHold } from './preview-session';

export type FocusAnchor = { id: string; anchored: boolean };

function useHold(id: string, wanted: boolean, hold: PreviewHold): void {
  useEffect(() => {
    if (!wanted) return undefined;
    beginPreview(id, hold);
    return () => endPreview(hold);
  }, [wanted, id, hold]);
}

export function useFocusAnchor(gesture: boolean, hover = false): FocusAnchor {
  const id = useId();
  const mine = usePreviewStore((s) => s.open && s.anchorId === id);
  const [lingering, setLingering] = useState(false);
  useHold(id, hover, 'hover');
  useHold(id, gesture, 'gesture');
  const wanted = gesture || hover;

  useEffect(() => {
    if (mine || wanted) {
      setLingering(true);
      return undefined;
    }
    const timer = setTimeout(() => setLingering(false), FOCUS_ANCHOR_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [mine, wanted]);

  return { id, anchored: wanted || mine || lingering };
}
