/** What a preset file from another app becomes, before the editor applies it. App-neutral: every reader fills this. */

export type ImportedEase = 'smooth' | 'linear' | 'hold';

/** One moment of a clip's motion. Missing fields keep the clip's own value. */
export type ImportedKey = {
  readonly atMs: number;
  /** 100 = fitted. */
  readonly scalePercent?: number;
  /** Offset of the centre as a share of the frame's width and height, x right, y down: 0 = centred, 0.5 = half a frame. */
  readonly xShare?: number;
  readonly yShare?: number;
  readonly rotationDegrees?: number;
  /** 0 to 1. */
  readonly opacity?: number;
  readonly ease: ImportedEase;
};

/** How the keys sit on a clip: from its start, back from its end, or stretched over its whole length. */
export type ImportedAnchor = 'in' | 'out' | 'stretch';

export type ImportedMotion = {
  readonly anchor: ImportedAnchor;
  /** Length the keys were made for; the end anchor and stretching count from it. */
  readonly spanMs: number;
  readonly keys: readonly ImportedKey[];
};

/** Colour of the whole film, sliders -100 to 100, 0 = unchanged. */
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
  /** Parts of the preset this editor cannot do, by their name in the other app. */
  readonly skipped: readonly string[];
};

/** A keyboard shortcut: the editor action's id and the keys, written as the editor writes them ("Ctrl+Shift+Z"). */
export type ImportedShortcut = { readonly actionId: string; readonly combo: string };

export type ImportResult = {
  readonly app: string;
  readonly what: string;
  readonly shortcuts: readonly ImportedShortcut[] | null;
  /** Editor actions the file names but leaves without a key. */
  readonly unboundActions: readonly string[];
  readonly effects: readonly ImportedEffect[];
  /** Whole items left out, with the reason, for the report. */
  readonly notes: readonly string[];
};

export type PresetReader = {
  readonly id: string;
  readonly app: string;
  readonly what: string;
  /** File endings this reader takes, with the dot, lower case. */
  readonly endings: readonly string[];
  /** True when the text is this reader's kind of file. */
  readonly recognises: (text: string) => boolean;
  readonly read: (text: string) => ImportResult;
};
