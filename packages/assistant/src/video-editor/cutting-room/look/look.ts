export type Look = {
  readonly brightness: number;
  readonly contrast: number;
  readonly saturation: number;
  readonly warmth: number;
};

export const LOOK_SLIDER_MIN = -100;
export const LOOK_SLIDER_MAX = 100;
export const LOOK_SLIDER_UNCHANGED = 0;

export const LOOK_KEYS = ['brightness', 'contrast', 'saturation', 'warmth'] as const;

export const NEUTRAL_LOOK: Look = Object.freeze({
  brightness: LOOK_SLIDER_UNCHANGED,
  contrast: LOOK_SLIDER_UNCHANGED,
  saturation: LOOK_SLIDER_UNCHANGED,
  warmth: LOOK_SLIDER_UNCHANGED,
});

export function clampSlider(value: number): number {
  if (!Number.isFinite(value)) return LOOK_SLIDER_UNCHANGED;
  return Math.min(LOOK_SLIDER_MAX, Math.max(LOOK_SLIDER_MIN, value));
}

export function clampLook(look: Look): Look {
  return {
    brightness: clampSlider(look.brightness),
    contrast: clampSlider(look.contrast),
    saturation: clampSlider(look.saturation),
    warmth: clampSlider(look.warmth),
  };
}

export function isNeutralLook(look: Look): boolean {
  return LOOK_KEYS.every((key) => clampSlider(look[key]) === LOOK_SLIDER_UNCHANGED);
}
