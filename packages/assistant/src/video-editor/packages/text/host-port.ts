import type { ComponentType } from 'react';
import type { IconProps } from '../../components/EditorIcons';

export type TextAlignment = 'left' | 'centre' | 'right';
export type MotionUnit = 'letter' | 'word' | 'whole' | 'spoken';
export type MotionWhen = 'in' | 'out' | 'both';

export type TextMotion = {
  readonly entrance: string;
  readonly addOn: string;
  readonly unit: MotionUnit;
  readonly when: MotionWhen;
  readonly durationMs: number;
  readonly delayMs: number;
  readonly intensityPercent: number;
  readonly repeat: boolean;
  readonly exit?: string;
  readonly exitMs?: number;
  readonly loopMs?: number;
  readonly loopPercent?: number;
};

export type MotionLimits = {
  readonly lengthMinMs: number;
  readonly lengthMaxMs: number;
  readonly delayMaxMs: number;
  readonly strengthMaxPercent: number;
};

export type CaptionFields = {
  readonly styleId: string;
  readonly highlight: string;
};

export type TextItem = {
  readonly words: string;
  readonly fontId: string;
  readonly colour: string;
  readonly align: TextAlignment;
  readonly caption?: CaptionFields;
  readonly motion?: TextMotion;
  readonly style?: object;
};

export type CaptionItem = TextItem & { readonly caption: CaptionFields };

export type Placement = {
  readonly scalePercent: number;
  readonly x: number;
  readonly y: number;
  readonly rotationDegrees: number;
};

export type TextPiece = {
  readonly id: string;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly content: TextItem;
  readonly placement: Placement;
  readonly overlay?: { readonly kindId: string; readonly accent: string };
};

export type TextTrack = {
  readonly id: string;
  readonly items: readonly TextPiece[];
};

export type EventSettings = Readonly<Record<string, string>>;

export type ListedEvent = {
  readonly id: string;
  readonly atSeconds: number;
  readonly kindId: string;
  readonly settings: EventSettings;
  readonly repeat: object;
};

export type TimeSpan = { readonly startMs: number; readonly endMs: number };

export type Film = {
  readonly textTracks: readonly TextTrack[];
  readonly eventList?: readonly ListedEvent[];
  readonly eventLooks?: { readonly flashes: readonly TimeSpan[] };
};

export type Selected =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'text';
      readonly itemId: string;
      readonly piece: TextPiece;
    }
  | { readonly kind: 'picture' | 'music'; readonly itemId: string };

declare const SHEET_INPUT: unique symbol;
export type SheetInput = { readonly [SHEET_INPUT]: true; readonly film: Film };

export type SheetHandlers = {
  readonly onChange: (film: Film) => void;
  readonly onSelect: (pieceId: string | null) => void;
  readonly newId: () => string;
};

export type Size = { readonly width: number; readonly height: number };
export type Matrix = {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
};
export type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Drawing = { readonly layout: Size };
export type OverlayJob = { readonly box: Size };
export type Edge = 'start' | 'end';
export type NamedRow = { readonly id: string; readonly name: string };
export type CaptionStyleRow = NamedRow & {
  readonly colour: string;
  readonly highlight: string;
  readonly fontId?: string;
  readonly motion?: TextMotion;
};
export type EventKind = {
  readonly id: string;
  readonly label: string;
  readonly icon: (props: IconProps) => JSX.Element;
  readonly defaults: EventSettings;
};

export type SheetProps = {
  readonly input: SheetInput;
  readonly selected: Selected;
  readonly close: () => void;
};

export type StylePart = 'letters' | 'background' | 'border' | 'outline' | 'effect';

export type ColourPickerProps = {
  value: string;
  onChange: (value: string) => void;
  onClose?: () => void;
};

export type TextKitParts = {
  readonly OverlaysSheet: ComponentType<SheetProps>;
  readonly PresetsSheet: ComponentType<SheetProps>;
  readonly EventsSheet: ComponentType<SheetProps>;
  readonly TitleTiles: ComponentType<{
    value: TextItem;
    onTemplate: (content: TextItem, placement: Placement) => void;
    onDone: () => void;
  }>;
  readonly TemplateShelf: ComponentType<{
    film: Film;
    playMs: number;
    pieceId: string;
    onApply: (film: Film, firstId: string) => void;
    newId: () => string;
  }>;
  readonly StyleControls: ComponentType<{
    value: TextItem;
    onChange: (next: TextItem) => void;
    onDone: () => void;
    ColourPicker?: ComponentType<ColourPickerProps>;
    part?: StylePart;
  }>;
  readonly FontList: ComponentType<{
    testId: string;
    value: string;
    onPick: (fontId: string) => void;
  }>;
  readonly SwatchRow: ComponentType<{
    label: string;
    testId: string;
    value: string;
    onPick: (colour: string) => void;
    ColourPicker?: ComponentType<ColourPickerProps>;
  }>;
  readonly LineStyleRows?: ComponentType<{
    value: TextItem;
    onChange: (next: TextItem) => void;
    ColourPicker?: ComponentType<ColourPickerProps>;
  }>;
  readonly AlignRow: ComponentType<{
    testId: string;
    value: TextAlignment;
    onPick: (align: TextAlignment) => void;
  }>;
  readonly CaptionStyleTile: ComponentType<{
    row: CaptionStyleRow;
    fontId: string;
    chosen: boolean;
    onChoose: () => void;
  }>;
  readonly PlacementControls: ComponentType<{
    placement: Placement;
    onChange: (next: Placement) => void;
  }>;
  readonly ColourPicker: ComponentType<ColourPickerProps>;
  readonly classes: TextKitClasses;
};

export type TextKitIcons = Readonly<
  Record<
    | 'caption'
    | 'colour'
    | 'editText'
    | 'effects'
    | 'transform'
    | 'split'
    | 'titleCard'
    | 'delete'
    | 'rename'
    | 'objects'
    | 'presets'
    | 'eventList',
    (props: IconProps) => JSX.Element
  >
>;

export type TextKitClasses = {
  readonly words: string;
  readonly label: string;
  readonly tiles: string;
  readonly actions: string;
  readonly tokens: string;
};

export type TextKit = {
  film(textTracks: readonly TextTrack[], eventList: readonly ListedEvent[], lengthMs: number): Film;
  filmWithEvents(film: Film): Film;
  restoredTextTracks(raw: unknown): TextTrack[];
  restoredEventList(raw: unknown): ListedEvent[];
  samePlainValue(one: unknown, other: unknown): boolean;
  selectedIn(film: Film, pieceId: string | null): Selected;
  sheetInput(film: Film, pieceId: string | null, playMs: number, handlers: SheetHandlers): SheetInput;
  withTextAt(film: Film, ms: number, pieceId: string, trackId: string): Film;
  withCaptionAt(film: Film, ms: number, pieceId: string, trackId: string): Film;
  withOverlayAt(film: Film, ms: number, row: NamedRow, pieceId: string, trackId: string): Film;
  moveText(film: Film, pieceId: string, startMs: number): Film;
  trimText(film: Film, pieceId: string, edge: Edge, deltaMs: number): Film;
  deleteText(film: Film, pieceId: string): Film;
  setTextContent(film: Film, pieceId: string, content: TextItem): Film;
  setTextPlacement(film: Film, pieceId: string, placement: Placement): Film;
  splitCaption(film: Film, pieceId: string, newId: () => string): Film;
  canSplitCaption(piece: TextPiece): boolean;
  isOverlay(piece: TextPiece): boolean;
  overlayName(piece: TextPiece): string | null;
  isCaption(item: TextItem): item is CaptionItem;
  loadFilmFonts(textTracks: readonly TextTrack[]): Promise<void>;
  isFontReady(fontId: string): boolean;
  prepareDrawing(context: Context2d, item: TextItem, baseSize: number, boxWidth?: number): Drawing;
  drawTextAt(context: Context2d, drawing: Drawing, matrix: Matrix, localMs: number, pieceMs: number, highlight?: number): void;
  placementMatrix(placement: Placement, piece: Size, frame: Size): Matrix;
  highlightAt(piece: TextPiece, localMs: number): number;
  overlayJob(piece: TextPiece): OverlayJob | null;
  drawOverlayAt(context: Context2d, job: OverlayJob, matrix: Matrix, localMs: number, pieceMs: number): void;
  baseSizePx(frameHeight: number): number;
  withMotion(item: TextItem, patch: Partial<TextMotion>): TextItem;
  readonly noRepeat: object;
  readonly defaultMotion: TextMotion;
  readonly motionLimits: MotionLimits;
  readonly noEntrance: string;
  readonly noAddOn: string;
  readonly entrances: readonly NamedRow[];
  readonly addOns: readonly NamedRow[];
  readonly captionStyles: readonly CaptionStyleRow[];
  readonly overlayRows: readonly NamedRow[];
  readonly eventKinds: readonly EventKind[];
  readonly icons: TextKitIcons;
};

export type TextLaneClasses = {
  readonly track: string;
  readonly block: string;
  readonly blockText: string;
  readonly blockTitle: string;
};

export type TextSnapEdge = 'body' | 'start' | 'end';

export type TextTrackHooks = {
  readonly useInTrack: (kind: 'text' | 'overlay') => (pieceId: string) => boolean;
  readonly snapTargets: (exceptId: string) => readonly number[];
  readonly snapped: (
    targets: readonly number[],
    startMs: number,
    lengthMs: number,
    deltaMs: number,
    edge: TextSnapEdge,
  ) => { readonly deltaMs: number; readonly guideMs: number | null };
  readonly showGuide: (atMs: number | null) => void;
};

export type TextToolKind = 'text' | 'caption' | 'overlays';

export type ToolsMoment = 'now' | 'on-release';

export type TextHost = {
  readonly tracks: TextTrackHooks;
  readonly useLengthMs: () => number;
  readonly usePlayMs: () => number;
  readonly lengthMs: () => number;
  readonly playSeconds: () => number;
  readonly clearClipPick: () => void;
  readonly showTools: (kind: TextToolKind, moment: ToolsMoment) => void;
  readonly prepare: () => Promise<void>;
  readonly laneClasses: TextLaneClasses;
  readonly kit: TextKit;
  readonly parts: () => TextKitParts;
};

let installed: TextHost | null = null;

export function installTextHost(host: TextHost): void {
  installed = host;
}

export function installedTextHost(): TextHost | null {
  return installed;
}

export function clearTextHost(): void {
  installed = null;
}

export function textHost(): TextHost {
  if (!installed) throw new Error('The text tools have no host: call installTextHost first');
  return installed;
}

export function textKit(): TextKit {
  return textHost().kit;
}

export function textParts(): TextKitParts {
  return textHost().parts();
}
