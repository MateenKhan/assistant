import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose, IconCutting } from '../../components/icons';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { EASE_ROWS } from '../legacy/cutting-room/model/keyframe-eases';
import { easeOfKeyframeAt } from '../legacy/cutting-room/model/piece-keyframes';
import { FIT_MODES, type FitMode, fitOf } from '../legacy/cutting-room/plain/framing';
import styles from '../rows/audio-rows.module.css';
import { updateVideoClip } from '../video-clips';
import { clearMotion, easeKeyframe } from './clip-edits';
import { asPiece } from './clip-piece';
import { MotionControls } from './MotionControls';
import { showHandles, toggleCropping, useAnimateMedia } from './media-store';
import { NoClipHint } from './NoClipHint';
import { useSelectedClip } from './selected-clip';

const MS_PER_SECOND = 1000;
const FIT_WORDS: Readonly<Record<FitMode, string>> = {
  fit: 'Fit',
  fill: 'Fill (crop)',
  blur: 'Blurred sides',
};

export default function MediaTransformOptions(): JSX.Element {
  const selected = useSelectedClip();
  const cropping = useAnimateMedia((state) => state.cropping);
  useEffect(() => {
    showHandles(true);
    return () => showHandles(false);
  }, []);
  if (!selected) return <NoClipHint testId="animate-transform-options" />;
  const { clip, localS } = selected;
  const ease = easeOfKeyframeAt(asPiece(clip), localS * MS_PER_SECOND);
  return (
    <div
      className={styles.panel}
      data-testid="animate-transform-options"
      data-clip={clip.id}
      data-keyframes={String(clip.keyframes?.length ?? 0)}
    >
      <MotionControls clip={clip} localS={localS} />
      <div className={styles.actions}>
        <IconButton
          icon={IconClose}
          label="Back to fitted, centred, upright and fully visible, with no keyframes"
          caption="Reset all"
          testId="animate-media-transform-reset"
          hitPad
          onClick={() => clearMotion(clip.id)}
        />
        <IconButton
          icon={IconCutting}
          label={cropping ? 'Done cropping' : 'Crop: drag the white edges on the picture to cut it down'}
          caption="Crop"
          pressed={cropping}
          testId="animate-media-crop-toggle"
          hitPad
          onClick={toggleCropping}
        />
        <IconButton
          icon={IconClose}
          label="Remove the crop"
          caption="Uncrop"
          disabled={!clip.crop}
          testId="animate-media-crop-reset"
          hitPad
          onClick={() => updateVideoClip(clip.id, (same) => ({ ...same, crop: undefined }))}
        />
      </div>
      {ease && (
        <>
          <span className={styles.heading}>Ease into the next keyframe</span>
          <ToggleRow testId="animate-media-ease">
            {EASE_ROWS.map((row) => (
              <ToggleChip
                key={row.name}
                label={row.caption}
                pressed={ease === row.name}
                testId={`animate-media-ease-${row.name}`}
                onClick={() => easeKeyframe(clip.id, localS, row.name)}
              />
            ))}
          </ToggleRow>
        </>
      )}
      <span className={styles.heading}>Framing</span>
      <ToggleRow testId="animate-media-fit">
        {FIT_MODES.map((fit) => (
          <ToggleChip
            key={fit}
            label={FIT_WORDS[fit]}
            pressed={fitOf(clip) === fit}
            testId={`animate-media-fit-${fit}`}
            onClick={() => updateVideoClip(clip.id, (same) => ({ ...same, fit }))}
          />
        ))}
      </ToggleRow>
      <span className={styles.note}>
        Drag the picture to move it, a corner to size it, the dot to turn it; on a phone pinch and twist with two fingers.
      </span>
    </div>
  );
}
