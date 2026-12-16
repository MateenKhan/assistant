import { easeAt, type CubicPoints } from '../third-party/cartcut/easing';

export type EaseName = 'smooth' | 'linear' | 'ease-in' | 'ease-out' | 'hold';

export type EaseRow = { readonly name: EaseName; readonly caption: string; readonly curve: CubicPoints | null };

export const DEFAULT_EASE: EaseName = 'smooth';

export const EASE_ROWS: readonly EaseRow[] = [
  { name: 'smooth', caption: 'Smooth', curve: [0.42, 0, 0.58, 1] },
  { name: 'linear', caption: 'Linear', curve: [0, 0, 1, 1] },
  { name: 'ease-in', caption: 'Ease in', curve: [0.42, 0, 1, 1] },
  { name: 'ease-out', caption: 'Ease out', curve: [0, 0, 0.58, 1] },
  { name: 'hold', caption: 'Hold', curve: null },
];

const CURVE_BY_NAME: ReadonlyMap<EaseName, CubicPoints | null> = new Map(EASE_ROWS.map((row) => [row.name, row.curve]));

export function isEaseName(value: unknown): value is EaseName {
  return typeof value === 'string' && CURVE_BY_NAME.has(value as EaseName);
}

export function easedShare(name: EaseName | undefined, share: number): number {
  const curve = CURVE_BY_NAME.get(name ?? DEFAULT_EASE);
  if (curve === undefined) return easedShare(DEFAULT_EASE, share);
  if (curve === null) return share >= 1 ? 1 : 0;
  return easeAt(curve, share);
}
