import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { SliderField } from '../rows/audio-field';
import rows from '../rows/audio-rows.module.css';
import { NOISE_DEFAULT_STRENGTH } from './noise';
import { usePickedSoundPiece } from './selected-piece';
import { useSoundSettings } from './sound-settings';

const PERCENT = 100;
const STRENGTH_STEP = 0.05;

export default function NoiseOptions(): JSX.Element {
  const piece = usePickedSoundPiece();
  const setNoise = piece?.kind.features.noise;
  const id = piece?.facts.id;
  const strength = useSoundSettings((state) => (id ? state.noise[id] : undefined));
  if (!piece || !setNoise || !id)
    return (
      <div className={rows.panel} data-testid="animate-noise-options">
        <span className={rows.note}>Add music or a sound with the Audio tool, then clean its hiss and hum here.</span>
      </div>
    );
  const on = strength !== undefined;
  return (
    <div className={rows.panel} data-testid="animate-noise-options" data-clip={id} data-on={on ? 'true' : 'false'}>
      <span className={rows.heading}>{piece.facts.name}</span>
      <ToggleRow testId="animate-noise-toggles">
        <ToggleChip
          label="Reduce noise"
          pressed={on}
          testId="animate-noise-on"
          onClick={() => setNoise(id, on ? null : NOISE_DEFAULT_STRENGTH)}
        />
      </ToggleRow>
      {on && (
        <SliderField
          label="Strength"
          shown={`${Math.round(strength * PERCENT)}%`}
          testId="animate-noise-strength"
          value={strength}
          min={0}
          max={1}
          step={STRENGTH_STEP}
          onChange={(value) => setNoise(id, value)}
        />
      )}
      <span className={rows.note}>
        Cuts rumble below the voice and quietens the hiss between sounds. Heard while playing and in the exported film.
      </span>
    </div>
  );
}
