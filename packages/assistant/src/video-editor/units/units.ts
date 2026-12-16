export type UnitId = 'mm' | 'cm' | 'm' | 'in' | 'ft';

export type UnitSpec = {
  id: UnitId;
  label: string;
  name: string;
  mmPer: number;
  decimals: number;
  step: number;
  keywords: string;
};

export const UNITS: Record<UnitId, UnitSpec> = {
  mm: {
    id: 'mm',
    label: 'mm',
    name: 'Millimetres',
    mmPer: 1,
    decimals: 1,
    step: 1,
    keywords: 'millimetre millimeter metric shop drawing default',
  },
  cm: {
    id: 'cm',
    label: 'cm',
    name: 'Centimetres',
    mmPer: 10,
    decimals: 2,
    step: 0.1,
    keywords: 'centimetre centimeter metric',
  },
  m: {
    id: 'm',
    label: 'm',
    name: 'Metres',
    mmPer: 1000,
    decimals: 3,
    step: 0.001,
    keywords: 'metre meter metric room plan floor',
  },
  in: {
    id: 'in',
    label: 'in',
    name: 'Inches',
    mmPer: 25.4,
    decimals: 3,
    step: 0.0625,
    keywords: 'inch inches imperial site client tape',
  },
  ft: {
    id: 'ft',
    label: 'ft',
    name: 'Feet',
    mmPer: 304.8,
    decimals: 1,
    step: 0.1,
    keywords: 'foot feet imperial site client mason sheet plot room',
  },
};

export const UNIT_IDS: UnitId[] = ['mm', 'cm', 'm', 'in', 'ft'];

export const DEFAULT_UNIT: UnitId = 'in';

export function isUnitId(value: unknown): value is UnitId {
  return typeof value === 'string' && value in UNITS;
}

export function toDisplay(mm: number, unit: UnitId): number {
  return mm / UNITS[unit].mmPer;
}

export function toMm(value: number, unit: UnitId): number {
  return value * UNITS[unit].mmPer;
}

export function quantiseMm(mm: number): number {
  if (!Number.isFinite(mm)) return 0;
  return Math.round(mm * 1e4) / 1e4;
}

export function dropTrailingZeros(fixed: string): string {
  let end = fixed.length;
  while (end > 0 && fixed[end - 1] === '0') end -= 1;
  if (end === fixed.length) return fixed;
  if (fixed[end - 1] === '.') end -= 1;
  return fixed.slice(0, end);
}

export function trim(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '0';
  let s = value.toFixed(decimals);
  if (s.includes('.')) s = dropTrailingZeros(s);
  if (s === '-0' || s === '') s = '0';
  return s;
}

export function decimalsForValue(unit: UnitId, mm: number, stepMm?: number): number {
  const base = decimalsFor(unit, stepMm);
  if (!Number.isFinite(mm) || mm === 0) return base;
  const spec = UNITS[unit];
  for (let d = base; d <= 8; d += 1) {
    if (trim(mm / spec.mmPer, d) !== '0') return d;
  }
  return 8;
}

export function formatMm(mm: number, unit: UnitId): string {
  return trim(toDisplay(mm, unit), decimalsForValue(unit, mm));
}

export function decimalsFor(unit: UnitId, stepMm?: number): number {
  const base = UNITS[unit].decimals;
  if (!stepMm || !Number.isFinite(stepMm) || stepMm <= 0) return base;
  const stepDisplay = toDisplay(stepMm, unit);
  const needed = Math.ceil(-Math.log10(stepDisplay));
  return Math.max(base, Math.min(6, needed));
}

export type Measure = 'length' | 'thickness';

export const THICKNESS_UNIT: UnitId = 'mm';

export function unitOfMeasure(measure: Measure, display: UnitId): UnitId {
  return measure === 'thickness' ? THICKNESS_UNIT : display;
}

export function thicknessText(mm: number): string {
  return `${formatMm(mm, THICKNESS_UNIT)} ${UNITS[THICKNESS_UNIT].label}`;
}
