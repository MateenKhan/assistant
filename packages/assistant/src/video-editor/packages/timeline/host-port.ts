import type { ComponentType, CSSProperties, RefObject } from 'react';
import type { MarqueeHost } from './marquee';

export type TimelineTool = 'select' | 'razor';

export type TimelinePick = {
  readonly lane: string;
  readonly key: number;
  readonly ids: readonly number[];
};

export type TimelineView = {
  readonly playing: boolean;
  readonly playMs: number;
  readonly lengthMs: number;
  readonly pxPerSecond: number;
  readonly viewWidth: number;
  readonly snap: boolean;
  readonly toolMode: TimelineTool;
  readonly pick: TimelinePick | null;
};

export type TimelineViewStore = {
  readonly use: <T>(select: (view: TimelineView) => T) => T;
  readonly get: () => TimelineView;
  readonly patch: (patch: Partial<TimelineView>) => void;
  readonly subscribe: (listener: (view: TimelineView, before: TimelineView) => void) => () => void;
};

export type TimelineMoves = {
  readonly seekToFrame: (seconds: number) => void;
  readonly seekMs: (ms: number) => void;
  readonly togglePlay: () => void;
  readonly zoomBy: (factor: number) => void;
  readonly zoomToFit: (headerPx: number) => void;
  readonly snapSeconds: (seconds: number) => number;
  readonly zoomStep: number;
};

export type TimelineClassName =
  | 'timeline'
  | 'timelineInner'
  | 'row'
  | 'laneHeader'
  | 'track'
  | 'ruler'
  | 'tick'
  | 'block'
  | 'blockEdge'
  | 'blockEdgeStart'
  | 'blockSwatch'
  | 'blockText'
  | 'blockTitle'
  | 'blockDetail'
  | 'snapGuide'
  | 'playLine'
  | 'beatLayer'
  | 'beatLine'
  | 'toolbar'
  | 'playButton'
  | 'time'
  | 'toolGroup'
  | 'toolDivider'
  | 'toolSpace';

export type TimelineClasses = Readonly<Record<TimelineClassName, string>>;

export type TimelineRowsProps = {
  readonly px: number;
  readonly desktop: boolean;
  readonly shows: (lane: string) => CSSProperties | undefined;
  readonly snapTargets: () => readonly number[];
  readonly showGuide: (atS: number | null) => void;
};

export type TimelineEdits = {
  readonly removeSelection: () => void;
  readonly useSelected: () => boolean;
  readonly useSplitReady: () => boolean;
  readonly split: () => void;
  readonly duplicate: (() => void) | null;
  readonly undo: (() => void) | null;
  readonly redo: (() => void) | null;
  readonly copy: (() => void) | null;
  readonly cut: (() => void) | null;
  readonly paste: (() => void) | null;
  readonly escape: () => void;
  readonly deselect?: () => boolean;
  readonly ownsKey: (event: KeyboardEvent) => boolean;
};

export type TimelineSnapSources = {
  readonly edgesMs: (exceptId: string | null) => readonly number[];
  readonly beatsMs: () => readonly number[];
  readonly gapMs: number;
};

export type TimelineToolbarSlots = {
  readonly Rate: ComponentType | null;
  readonly EditExtra: ComponentType | null;
  readonly End: ComponentType<{ readonly freeCameraButton: boolean }> | null;
};

export type DraggedClip = {
  readonly kind: string;
  readonly clipId: string;
  readonly trackId: string;
  readonly startMs: number;
  readonly lengthMs: number;
};

export type ClipLanding = {
  readonly trackKind: string;
  readonly trackId: string | null;
  readonly besideTrackId: string;
  readonly above: boolean;
  readonly startMs: number;
};

export type ClipDragHost = {
  readonly find: (block: HTMLElement) => DraggedClip | null;
  readonly accepts: (clipKind: string, trackKind: string) => boolean;
  readonly land: (clip: DraggedClip, landing: ClipLanding) => void;
};

export type RowDragHost = {
  readonly move: (key: string, beforeKey: string | null) => void;
};

/** Editor actions the keyboard shortcuts can reach beyond the timeline itself. */
export type TimelineShortcutExtras = {
  readonly loop?: () => void;
  readonly slower?: () => void;
  readonly faster?: () => void;
  readonly normalRate?: () => void;
  readonly saveFilm?: () => void;
  readonly openFilm?: () => void;
  readonly exportFilm?: () => void;
  /** Every cut and clip edge, for Up and Down (go to the previous or next edit point). Default: the snap edges. */
  readonly editPointsMs?: () => readonly number[];
};

export type TimelineHost = {
  readonly view: TimelineViewStore;
  readonly moves: TimelineMoves;
  readonly classes: TimelineClasses;
  readonly usePhone: () => boolean;
  readonly useEdgeTargets: () => readonly number[];
  readonly useEndSeconds: () => number;
  readonly useBody: (root: RefObject<HTMLDivElement>, desktop: boolean) => void;
  readonly useBeatLinesMs: () => readonly number[];
  readonly Rows: ComponentType<TimelineRowsProps>;
  readonly RulerArt: ComponentType<{ readonly px: number }> | null;
  readonly Overlay: ComponentType<{
    readonly rootRef: RefObject<HTMLDivElement>;
  }> | null;
  readonly scrubStop: string;
  readonly snap: TimelineSnapSources;
  readonly edits: TimelineEdits;
  readonly toolbar: TimelineToolbarSlots;
  readonly splitLabel: string;
  readonly clipDrag?: ClipDragHost;
  readonly rowDrag?: RowDragHost;
  readonly shortcuts?: TimelineShortcutExtras;
  /** Selecting several clips at once (box and Shift-click). Without it the timeline selects one clip at a time. */
  readonly marquee?: MarqueeHost;
};

let current: TimelineHost | null = null;

export function setTimelineHost(host: TimelineHost): void {
  current = host;
}

export function timelineHost(): TimelineHost {
  if (!current) throw new Error('The timeline has no host');
  return current;
}
