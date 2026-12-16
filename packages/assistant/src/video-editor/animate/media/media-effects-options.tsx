import { AdjustmentControls } from '../adjust/AdjustmentControls';
import { ADJUSTMENT_LANE } from '../adjust/adjustment-store';
import { useAnimate } from '../animate-store';
import { EFFECT_ROWS } from '../legacy/cutting-room/effects/effect-catalogue';
import { findEffect, STRENGTH_MAX, STRENGTH_MIN } from '../legacy/cutting-room/effects/piece-effects';
import { SliderField } from '../rows/audio-field';
import styles from '../rows/audio-rows.module.css';
import { EffectPresetRows } from './EffectPresetRows';
import { MaskControls } from './MaskControls';
import { setClipEffect } from './media-clip-options';
import { NoClipHint } from './NoClipHint';
import { useSelectedClip } from './selected-clip';

const STRENGTH_STEP = 5;
const STRENGTH_ROWS = EFFECT_ROWS.filter((row) => row.kind === 'colour' || row.kind === 'vignette');

export default function MediaEffectsOptions(): JSX.Element {
  const selected = useSelectedClip();
  const pick = useAnimate((state) => state.pick);
  if (pick?.lane === ADJUSTMENT_LANE) return <AdjustmentControls layerKey={pick.key} />;
  if (!selected) return <NoClipHint testId="animate-effects-options" />;
  const { clip } = selected;
  return (
    <div className={styles.panel} data-testid="animate-effects-options" data-clip={clip.id}>
      {STRENGTH_ROWS.map((row) => {
        const value = findEffect(clip.effects ?? [], row.id)?.strength ?? STRENGTH_MIN;
        return (
          <SliderField
            key={row.id}
            label={row.name}
            shown={`${value}%`}
            testId={`animate-effect-${row.id}`}
            value={value}
            min={STRENGTH_MIN}
            max={STRENGTH_MAX}
            step={STRENGTH_STEP}
            onChange={(next) => setClipEffect(clip, row.id, next)}
          />
        );
      })}
      <EffectPresetRows clip={clip} />
      <MaskControls clip={clip} />
      <span className={styles.note}>Effects show in the preview and the exported MP4. Fades are under Clip.</span>
    </div>
  );
}
