import { DEFAULT_EFFECT_SIZE_PERCENT, DEFAULT_GRADIENT_ANGLE_DEGREES, type EffectKind, type TextEffect, type TextGradient } from '../text/text-style';
import { SWATCHES, swatchColour, swatchPaint, type Swatch } from './text-options';

export interface GradientPreset {
  readonly id: string;
  readonly name: string;
  readonly swatches: readonly [string, string, string];
}

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  { id: 'sea', name: 'Sea', swatches: ['mint', 'sky', 'white'] },
  { id: 'sunset', name: 'Sunset', swatches: ['coral', 'yellow', 'white'] },
  { id: 'steel', name: 'Steel', swatches: ['white', 'grey', 'sky'] },
  { id: 'fire', name: 'Fire', swatches: ['yellow', 'coral', 'black'] },
];

export interface EffectTile {
  readonly kind: EffectKind;
  readonly name: string;
}

export const EFFECT_TILES: readonly EffectTile[] = [
  { kind: 'glow', name: 'Glow' },
  { kind: 'outline', name: 'Outline' },
  { kind: 'depth', name: '3D' },
  { kind: 'neon', name: 'Neon' },
];

const DEFAULT_EFFECT_SWATCH = 'black';

const swatchById = (id: string): Swatch => SWATCHES.find((each) => each.id === id) ?? SWATCHES[0];

export function presetPaint(preset: GradientPreset): string {
  return `linear-gradient(90deg, ${preset.swatches.map((id) => swatchPaint(swatchById(id))).join(', ')})`;
}

export function presetGradient(preset: GradientPreset, flowing: boolean, angleDegrees = DEFAULT_GRADIENT_ANGLE_DEGREES): TextGradient {
  const [from, via, to] = preset.swatches.map((id) => swatchColour(swatchById(id)));
  return { from, via, to, angleDegrees, flowing };
}

export function presetOf(gradient: TextGradient | null): string | null {
  if (!gradient) return null;
  return GRADIENT_PRESETS.find((preset) => {
    const made = presetGradient(preset, gradient.flowing);
    return made.from === gradient.from && made.via === gradient.via && made.to === gradient.to;
  })?.id ?? null;
}

export function effectOf(kind: EffectKind, previous: TextEffect | null): TextEffect {
  return { kind, colour: previous?.colour ?? swatchColour(swatchById(DEFAULT_EFFECT_SWATCH)), sizePercent: previous?.sizePercent ?? DEFAULT_EFFECT_SIZE_PERCENT };
}
