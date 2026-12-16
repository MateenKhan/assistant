import { applyGesture, bindGestures } from '../packages/gestures';
import { installTextGestures, installTextHost, type TextHost, type TextKitParts } from '../packages/text';
import styles from './animate-view.module.css';
import { patchAnimate, playSeconds, useAnimate } from './animate-store';
import { INTERIOR_TEXT_KIT } from './text-kit';
import { requestTextTools } from './text-tools-request';
import { showSnapGuide, snappedDeltaMs, snapTargetsMs } from './tracks/snap-targets';
import { useInTrack } from './tracks/TrackScope';

let parts: TextKitParts | null = null;

const ANIMATE_TEXT_HOST: TextHost = {
  tracks: {
    useInTrack,
    snapTargets: snapTargetsMs,
    snapped: snappedDeltaMs,
    showGuide: showSnapGuide,
  },
  useLengthMs: () => useAnimate((state) => state.lengthMs),
  usePlayMs: () => useAnimate((state) => state.playMs),
  lengthMs: () => useAnimate.getState().lengthMs,
  playSeconds,
  clearClipPick: () => patchAnimate({ pick: null }),
  showTools: requestTextTools,
  prepare: async () => {
    const [{ ensureEditorHost }, loaded] = await Promise.all([import('./export/animate-film'), import('./TextKitParts')]);
    ensureEditorHost();
    parts = loaded.INTERIOR_TEXT_PARTS;
  },
  laneClasses: {
    track: styles.track,
    block: styles.block,
    blockText: styles.blockText,
    blockTitle: styles.blockTitle,
  },
  kit: INTERIOR_TEXT_KIT,
  parts: () => {
    if (!parts) throw new Error('The text tool parts load with prepare()');
    return parts;
  },
};

export function installAnimateTextHost(): TextHost {
  installTextGestures({ bind: bindGestures, apply: applyGesture });
  installTextHost(ANIMATE_TEXT_HOST);
  return ANIMATE_TEXT_HOST;
}
