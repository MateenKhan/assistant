import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose } from '../legacy/cutting-room/host/icons';
import { isNeutralLook, LOOK_KEYS, LOOK_SLIDER_MAX, LOOK_SLIDER_MIN, NEUTRAL_LOOK } from '../legacy/cutting-room/look/look';
import { SliderField } from './audio-field';
import styles from './audio-rows.module.css';
import { followLookPreview, setLook, useAnimateColour } from './colour-store';

const LOOK_WORDS: Readonly<Record<(typeof LOOK_KEYS)[number], string>> = {
  brightness: 'Brightness',
  contrast: 'Contrast',
  saturation: 'Saturation',
  warmth: 'Warmth',
};
const LOOK_STEP = 1;

export default function ColourOptions(): JSX.Element {
  const look = useAnimateColour((state) => state.look);
  useEffect(followLookPreview, []);
  return (
    <div className={styles.panel} data-testid="animate-colour-options">
      {LOOK_KEYS.map((key) => (
        <SliderField
          key={key}
          label={LOOK_WORDS[key]}
          shown={look[key] > 0 ? `+${look[key]}` : String(look[key])}
          testId={`animate-colour-${key}`}
          value={look[key]}
          min={LOOK_SLIDER_MIN}
          max={LOOK_SLIDER_MAX}
          step={LOOK_STEP}
          onChange={(value) => setLook({ ...look, [key]: value })}
        />
      ))}
      <div className={styles.actions}>
        <IconButton
          icon={IconClose}
          label="Back to the true colours"
          caption="Reset"
          testId="animate-colour-reset"
          disabled={isNeutralLook(look)}
          onClick={() => setLook(NEUTRAL_LOOK)}
        />
      </div>
      <span className={styles.note}>The look applies to the whole film, in the preview and the exported MP4.</span>
    </div>
  );
}
