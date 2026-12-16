import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconDelete } from '../../components/panel-icons';
import { IconPresets } from '../legacy/cutting-room/host/icons';
import styles from '../rows/audio-rows.module.css';
import type { VideoClip } from '../video-clips';
import {
  applyEffectPreset,
  effectPresetsIn,
  forgetEffectPreset,
  hasEffects,
  keepClipEffects,
  loadEffectPresets,
  presetSummary,
  useEffectPresets,
  usePresetFailure,
} from './effect-presets';
import { ImportPresetsButton } from './ImportPresetsButton';
import list from './preset-list.module.css';

export function EffectPresetRows({ clip }: { readonly clip: VideoClip }): JSX.Element {
  const presets = effectPresetsIn(useEffectPresets());
  const failure = usePresetFailure();
  useEffect(loadEffectPresets, []);
  return (
    <>
      <span className={styles.heading}>Presets</span>
      <div className={styles.actions}>
        <IconButton
          icon={IconPresets}
          label="Keep this clip's effects as a preset"
          caption="Keep"
          testId="animate-effect-preset-keep"
          disabled={!hasEffects(clip)}
          onClick={() => keepClipEffects(clip)}
        />
        <ImportPresetsButton />
      </div>
      <ul className={list.list} data-testid="animate-effect-presets" data-count={String(presets.length)}>
        {presets.map((preset) => (
          <li key={preset.id} className={list.row} data-testid={`animate-effect-preset-${preset.id}`}>
            <button
              type="button"
              className={list.apply}
              title={presetSummary(preset)}
              aria-label={presetSummary(preset)}
              data-testid={`animate-effect-preset-apply-${preset.id}`}
              onClick={() => applyEffectPreset(clip.id, preset)}
            >
              <span className={list.name}>{preset.name}</span>
              {preset.body.from && <span className={list.from}>{preset.body.from}</span>}
            </button>
            <IconButton
              icon={IconDelete}
              label={`Delete the preset "${preset.name}"`}
              tone="danger"
              testId={`animate-effect-preset-delete-${preset.id}`}
              onClick={() => forgetEffectPreset(preset.id)}
            />
          </li>
        ))}
      </ul>
      {failure && (
        <span className={styles.note} role="alert" data-testid="animate-effect-preset-failure">
          {failure}
        </span>
      )}
    </>
  );
}
