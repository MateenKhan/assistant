import type { EffectPreset, Preset } from '../legacy/cutting-room/presets/preset-record';
import { deletePreset, loadPresets, savePreset, usePresets } from '../legacy/cutting-room/presets/use-presets';
import { setLook } from '../rows/colour-store';
import { updateVideoClip, type VideoClip } from '../video-clips';
import { withPresetMotion } from './preset-motion';

function isEffectPreset(preset: Preset): preset is EffectPreset {
  return preset.kind === 'effect';
}

export function effectPresetsIn(presets: readonly Preset[]): readonly EffectPreset[] {
  return presets.filter(isEffectPreset);
}

export function useEffectPresets(): readonly Preset[] {
  return usePresets((state) => state.presets);
}

export function usePresetFailure(): string | null {
  return usePresets((state) => state.failure);
}

export function loadEffectPresets(): void {
  if (!usePresets.getState().loaded) void loadPresets();
}

export function hasEffects(clip: VideoClip): boolean {
  return (clip.effects?.length ?? 0) > 0;
}

export function keepClipEffects(clip: VideoClip): void {
  if (!hasEffects(clip)) return;
  savePreset('effect', { effects: (clip.effects ?? []).map((each) => ({ ...each })) });
}

export function applyEffectPreset(clipId: string, preset: EffectPreset): void {
  const { body } = preset;
  const effects = (body.effects ?? []).map((each) => ({ ...each }));
  updateVideoClip(clipId, (clip) => {
    // A preset from another app keeps the clip's own effects; one kept here replaces them, as before.
    const dressed = body.from ? clip : { ...clip, effects: effects.length > 0 ? effects : undefined };
    return body.motion ? withPresetMotion(dressed, body.motion) : dressed;
  });
  // Colour in this editor is the whole film's.
  if (body.from && body.look) setLook(body.look);
}

/** What applying the preset does, for its button. */
export function presetSummary(preset: EffectPreset): string {
  const parts = [
    preset.body.motion ? 'motion keyframes' : '',
    (preset.body.effects?.length ?? 0) > 0 ? 'effects' : '',
    preset.body.from && preset.body.look ? 'colour of the whole film' : '',
  ].filter(Boolean);
  const from = preset.body.from ? ` (from ${preset.body.from})` : '';
  return `Put "${preset.name}"${from} on this clip: ${parts.join(', ') || 'no change'}`;
}

export function forgetEffectPreset(presetId: string): void {
  deletePreset(presetId);
}
