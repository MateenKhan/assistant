import { NEUTRAL_LOOK, type Look } from '../look/look';
import { NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';

export type NumberRecord<V> = { readonly [K in keyof V]: number };

export interface ValueRow<V> {
  readonly key: keyof V & string;
  readonly caption: string;
  readonly testId: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly neutral: number;
  readonly suffix: string;
  readonly storedPerShown: number;
}

const UNIT_PER_SHOWN = 1;
const PERCENT_SUFFIX = '%';
const DEGREE_SUFFIX = '°';
const NO_SUFFIX = '';
const SLIDER_STEP = 1;
const LOOK_MIN = -100;
const LOOK_MAX = 100;
const SCALE_MIN_PERCENT = 10;
const SCALE_MAX_PERCENT = 400;
const OFFSET_LIMIT_PERCENT = 100;
const SHORT_SIDE_PER_PERCENT = 0.01;
const ROTATION_LIMIT_DEGREES = 180;

const lookRow = (key: keyof Look & string, caption: string): ValueRow<Look> => ({
  key,
  caption,
  testId: `cutting-look-${key}`,
  min: LOOK_MIN,
  max: LOOK_MAX,
  step: SLIDER_STEP,
  neutral: NEUTRAL_LOOK[key],
  suffix: NO_SUFFIX,
  storedPerShown: UNIT_PER_SHOWN,
});

export const LOOK_ROWS: readonly ValueRow<Look>[] = [
  lookRow('brightness', 'Brightness'),
  lookRow('contrast', 'Contrast'),
  lookRow('saturation', 'Saturation'),
  lookRow('warmth', 'Warmth'),
];

type PlacementRowData = Pick<ValueRow<Placement>, 'key' | 'caption' | 'min' | 'max' | 'suffix' | 'storedPerShown'>;

const placementRow = (row: PlacementRowData): ValueRow<Placement> => ({
  ...row,
  testId: `cutting-transform-${row.key}`,
  step: SLIDER_STEP,
  neutral: NEUTRAL_PLACEMENT[row.key],
});

export const PLACEMENT_ROWS: readonly ValueRow<Placement>[] = [
  placementRow({ key: 'scalePercent', caption: 'Scale', min: SCALE_MIN_PERCENT, max: SCALE_MAX_PERCENT, suffix: PERCENT_SUFFIX, storedPerShown: UNIT_PER_SHOWN }),
  placementRow({ key: 'x', caption: 'Position X', min: -OFFSET_LIMIT_PERCENT, max: OFFSET_LIMIT_PERCENT, suffix: PERCENT_SUFFIX, storedPerShown: SHORT_SIDE_PER_PERCENT }),
  placementRow({ key: 'y', caption: 'Position Y', min: -OFFSET_LIMIT_PERCENT, max: OFFSET_LIMIT_PERCENT, suffix: PERCENT_SUFFIX, storedPerShown: SHORT_SIDE_PER_PERCENT }),
  placementRow({ key: 'rotationDegrees', caption: 'Rotation', min: -ROTATION_LIMIT_DEGREES, max: ROTATION_LIMIT_DEGREES, suffix: DEGREE_SUFFIX, storedPerShown: UNIT_PER_SHOWN }),
];

export type Opacity = { readonly opacity: number };

const OPACITY_MAX_PERCENT = 100;
const OPACITY_PER_PERCENT = 0.01;

export const OPACITY_ROW: ValueRow<Opacity> = {
  key: 'opacity',
  caption: 'Opacity',
  testId: 'cutting-transform-opacity',
  min: 0,
  max: OPACITY_MAX_PERCENT,
  step: SLIDER_STEP,
  neutral: OPACITY_MAX_PERCENT * OPACITY_PER_PERCENT,
  suffix: PERCENT_SUFFIX,
  storedPerShown: OPACITY_PER_PERCENT,
};

export function shownValue<V>(row: ValueRow<V>, stored: number): number {
  return Math.round(stored / row.storedPerShown);
}

export function clampShown<V>(row: ValueRow<V>, raw: number): number {
  if (!Number.isFinite(raw)) return shownValue(row, row.neutral);
  return Math.min(row.max, Math.max(row.min, Math.round(raw / row.step) * row.step));
}

export function withShownValue<V extends NumberRecord<V>>(row: ValueRow<V>, values: V, raw: number): V {
  return { ...values, [row.key]: clampShown(row, raw) * row.storedPerShown };
}

export function withNeutralValue<V extends NumberRecord<V>>(row: ValueRow<V>, values: V): V {
  return { ...values, [row.key]: row.neutral };
}
