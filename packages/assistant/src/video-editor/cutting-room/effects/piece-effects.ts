import { effectRow, type EffectKind, type EffectRow } from './effect-catalogue';

export const STRENGTH_MIN = 0;
export const STRENGTH_MAX = 100;
export const DEFAULT_STRENGTH = 100;
export const FADE_SECONDS_MIN = 0;
export const DEFAULT_FADE_SECONDS = 1;

export type PieceEffect = { readonly id: string; readonly strength?: number; readonly lengthSeconds?: number };

type Setting = {
  readonly field: 'strength' | 'lengthSeconds';
  readonly min: number;
  readonly max: number;
  readonly fallback: number;
};

const STRENGTH_SETTING: Setting = { field: 'strength', min: STRENGTH_MIN, max: STRENGTH_MAX, fallback: DEFAULT_STRENGTH };
const LENGTH_SETTING: Setting = {
  field: 'lengthSeconds',
  min: FADE_SECONDS_MIN,
  max: Number.POSITIVE_INFINITY,
  fallback: DEFAULT_FADE_SECONDS,
};

export const SETTING_BY_KIND: Readonly<Record<EffectKind, Setting>> = Object.freeze({
  colour: STRENGTH_SETTING,
  vignette: STRENGTH_SETTING,
  'fade-in': LENGTH_SETTING,
  'fade-out': LENGTH_SETTING,
});

function clampTo(setting: Setting, value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return setting.fallback;
  return Math.min(setting.max, Math.max(setting.min, value));
}

export function settingValue(row: EffectRow, effect: PieceEffect): number {
  const setting = SETTING_BY_KIND[row.kind];
  return clampTo(setting, effect[setting.field]);
}

export function makePieceEffect(id: string, value: number): PieceEffect | undefined {
  const row = effectRow(id);
  if (!row) return undefined;
  const setting = SETTING_BY_KIND[row.kind];
  return { id, [setting.field]: clampTo(setting, value) };
}

export function findEffect(effects: readonly PieceEffect[], id: string): PieceEffect | undefined {
  return effects.find((effect) => effect.id === id);
}

export const ABSENT_EFFECT_VALUE = 0;

export function effectValueByKind(effects: readonly PieceEffect[], kind: EffectKind): number {
  for (const effect of effects) {
    const row = effectRow(effect.id);
    if (row && row.kind === kind) return settingValue(row, effect);
  }
  return ABSENT_EFFECT_VALUE;
}
