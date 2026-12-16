import { IconButton } from '../../components/IconButton';
import { IconDelete } from '../../components/panel-icons';
import { patchAnimate } from '../animate-store';
import { EFFECT_ROWS } from '../legacy/cutting-room/effects/effect-catalogue';
import { findEffect, STRENGTH_MAX, STRENGTH_MIN } from '../legacy/cutting-room/effects/piece-effects';
import { LOOK_KEYS, LOOK_SLIDER_MAX, LOOK_SLIDER_MIN } from '../legacy/cutting-room/look/look';
import { SliderField } from '../rows/audio-field';
import styles from '../rows/audio-rows.module.css';
import { removeAdjustment, setAdjustmentEffect, setAdjustmentLook, useAdjustments } from './adjustment-store';

/** The picked adjustment layer's settings, in the Effects tool. */

const STEP = 5;
const EFFECT_ROWS_SHOWN = EFFECT_ROWS.filter((row) => row.kind === 'colour' || row.kind === 'vignette');
const LOOK_NAMES: Readonly<Record<(typeof LOOK_KEYS)[number], string>> = {
  brightness: 'Brightness',
  contrast: 'Contrast',
  saturation: 'Saturation',
  warmth: 'Warmth',
};

export function AdjustmentControls({ layerKey }: { readonly layerKey: number }): JSX.Element | null {
  const layer = useAdjustments((state) => state.layers.find((each) => each.key === layerKey));
  if (!layer) return null;
  return (
    <div className={styles.panel} data-testid="animate-adjustment-options" data-layer={String(layer.key)}>
      <span className={styles.heading}>Adjustment layer</span>
      <span className={styles.note}>
        Changes everything on screen from {layer.startS.toFixed(1)} s to {(layer.startS + layer.seconds).toFixed(1)} s: the video and the 3D
        view. Drag or trim its block on the Adjust row.
      </span>
      {LOOK_KEYS.map((name) => (
        <SliderField
          key={name}
          label={LOOK_NAMES[name]}
          shown={String(layer.look[name])}
          testId={`animate-adjustment-${name}`}
          value={layer.look[name]}
          min={LOOK_SLIDER_MIN}
          max={LOOK_SLIDER_MAX}
          step={STEP}
          onChange={(value) => setAdjustmentLook(layer.key, { ...layer.look, [name]: value })}
        />
      ))}
      {EFFECT_ROWS_SHOWN.map((row) => {
        const value = findEffect(layer.effects, row.id)?.strength ?? STRENGTH_MIN;
        return (
          <SliderField
            key={row.id}
            label={row.name}
            shown={`${value}%`}
            testId={`animate-adjustment-effect-${row.id}`}
            value={value}
            min={STRENGTH_MIN}
            max={STRENGTH_MAX}
            step={STEP}
            onChange={(next) => setAdjustmentEffect(layer.key, row.id, next)}
          />
        );
      })}
      <div className={styles.actions}>
        <IconButton
          icon={IconDelete}
          label="Remove this adjustment layer"
          caption="Remove"
          tone="danger"
          testId="animate-adjustment-remove"
          hitPad
          onClick={() => {
            removeAdjustment(layer.key);
            patchAnimate({ pick: null });
          }}
        />
      </div>
    </div>
  );
}
