import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconPlay, IconStopRecording } from '../../components/EditorIcons';
import { IconDelete, IconKeyframe, IconRadius, IconRefit, IconSelect } from '../../components/PanelIcons';
import { useAnimate } from '../animate-store';
import { SliderField } from '../rows/AudioField';
import styles from '../rows/audio-rows.module.css';
import { kindOf, useVideoClips, type VideoClip } from '../video-clips';
import { defaultMask, maskBoxAt, setClipMask, upsertMaskKeyframe } from './mask-model';
import { trackMaskForward } from './mask-tracker';

const MS_PER_SECOND = 1000;
const PERCENT = 100;

function updateClips(fn: (clips: readonly VideoClip[]) => readonly VideoClip[]): void {
  useVideoClips.setState((state) => ({ clips: fn(state.clips) }));
}

export function MaskControls({ clip }: Readonly<{ clip: VideoClip }>): JSX.Element {
  const playMs = useAnimate((state) => state.playMs);
  const localS = Math.max(0, Math.min(clip.seconds, playMs / MS_PER_SECOND - clip.startS));
  const mask = clip.mask;
  const [tracking, setTracking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), [clip.id]);

  const setShape = (shape: 'rect' | 'ellipse'): void => {
    setClipMask(
      clip,
      (current) => (current ? { ...current, shape } : defaultMask(shape)),
      updateClips,
    );
  };

  const toggleTrack = async (): Promise<void> => {
    if (tracking) {
      abortRef.current?.abort();
      setTracking(false);
      return;
    }
    if (!mask) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setTracking(true);
    setProgress(0);
    setError(null);
    try {
      const keys = await trackMaskForward(clip, mask, localS, controller.signal, (_key, share) => {
        setProgress(Math.round(share * PERCENT));
      });
      if (!controller.signal.aborted && keys.length > 0) {
        setClipMask(
          clip,
          (current) => {
            if (!current) return undefined;
            const kept = (current.keyframes ?? []).filter((entry) => entry.atS < keys[0].atS - 0.04);
            return { ...current, keyframes: [...kept, ...keys].sort((a, b) => a.atS - b.atS) };
          },
          updateClips,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mask tracking failed.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <div data-testid="animate-mask-controls" style={{ display: 'grid', gap: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
      <span className={styles.note}>Mask</span>
      <div className={styles.actions}>
        <IconButton
          icon={IconSelect}
          label="Rectangle mask"
          caption="Rect"
          testId="animate-mask-rect"
          pressed={mask?.shape === 'rect'}
          onClick={() => setShape('rect')}
        />
        <IconButton
          icon={IconRadius}
          label="Ellipse mask"
          caption="Ellipse"
          testId="animate-mask-ellipse"
          pressed={mask?.shape === 'ellipse'}
          onClick={() => setShape('ellipse')}
        />
        {mask && (
          <>
            <IconButton
              icon={IconRefit}
              label="Invert mask"
              caption="Invert"
              testId="animate-mask-invert"
              pressed={mask.invert}
              onClick={() => setClipMask(clip, (cur) => (cur ? { ...cur, invert: !cur.invert } : undefined), updateClips)}
            />
            <IconButton
              icon={IconKeyframe}
              label="Add mask keyframe at play line"
              caption={mask.keyframes?.length ? `Key (${mask.keyframes.length})` : 'Key'}
              testId="animate-mask-keyframe"
              onClick={() =>
                setClipMask(
                  clip,
                  (cur) => (cur ? upsertMaskKeyframe(cur, localS, maskBoxAt(cur, localS)) : undefined),
                  updateClips,
                )
              }
            />
            {kindOf(clip) === 'video' && (
              <IconButton
                icon={tracking ? IconStopRecording : IconPlay}
                label={tracking ? 'Stop tracking mask' : 'Track mask forward'}
                caption={tracking ? `${progress}%` : 'Track'}
                tone="accent"
                testId="animate-mask-track"
                onClick={() => void toggleTrack()}
              />
            )}
            <IconButton
              icon={IconDelete}
              label="Remove mask"
              caption="Clear"
              testId="animate-mask-remove"
              onClick={() => setClipMask(clip, () => undefined, updateClips)}
            />
          </>
        )}
      </div>
      {mask && (
        <SliderField
          label="Feather"
          shown={`${mask.feather}px`}
          testId="animate-mask-feather"
          value={mask.feather}
          min={0}
          max={40}
          step={1}
          onChange={(feather) => setClipMask(clip, (cur) => (cur ? { ...cur, feather } : undefined), updateClips)}
        />
      )}
      {error && <span className={styles.note}>{error}</span>}
    </div>
  );
}
