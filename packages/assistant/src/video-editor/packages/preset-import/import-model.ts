export type ImportedEase = 'smooth' | 'linear' | 'hold';

export type ImportedKey = {
  readonly atMs: number;
  readonly scalePercent?: number;
  readonly xShare?: number;
  readonly yShare?: number;
  readonly rotationDegrees?: number;
  readonly opacity?: number;
  readonly ease: ImportedEase;
};

export type ImportedAnchor = 'in' | 'out' | 'stretch';

export type ImportedMotion = {
  readonly anchor: ImportedAnchor;
  readonly spanMs: number;
  readonly keys: readonly ImportedKey[];
};

export type ImportedLook = {
  readonly brightness?: number;
  readonly contrast?: number;
  readonly saturation?: number;
  readonly warmth?: number;
};

export type ImportedEffect = {
  readonly name: string;
  readonly description: string;
  readonly motion: ImportedMotion | null;
  readonly look: ImportedLook | null;
  readonly skipped: readonly string[];
};

export type ImportedShortcut = { readonly actionId: string; readonly combo: string };

export type ImportResult = {
  readonly app: string;
  readonly what: string;
  readonly shortcuts: readonly ImportedShortcut[] | null;
  readonly unboundActions: readonly string[];
  readonly effects: readonly ImportedEffect[];
  readonly notes: readonly string[];
};

export type PresetReader = {
  readonly id: string;
  readonly app: string;
  readonly what: string;
  readonly endings: readonly string[];
  readonly recognises: (text: string) => boolean;
  readonly read: (text: string) => ImportResult;
};
