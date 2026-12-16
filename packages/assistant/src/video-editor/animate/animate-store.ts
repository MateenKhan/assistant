import { create } from 'zustand';

export type AnimateLane = 'camera' | 'motion' | 'style' | 'adjustment';

export type AnimatePick = {
  readonly lane: AnimateLane;
  readonly key: number;
  readonly ids: readonly number[];
};

export type LibraryFocus = 'camera' | 'motion' | 'style';

export type AnimateWorkspace = 'scene' | 'footage';

export type DeskOrder = 'left-tools' | 'right-tools';
export type DeskStack = 'stage-top' | 'timeline-top';
export type LeftStack = 'tools-top' | 'options-top';
export type PhoneStack = 'stage-top' | 'dock-top';

export type TimelineTool = 'select' | 'razor';

type AnimateState = {
  readonly open: boolean;
  readonly ready: boolean;
  readonly playing: boolean;
  readonly playMs: number;
  readonly lengthMs: number;
  readonly pxPerSecond: number;
  readonly viewWidth: number;
  readonly snap: boolean;
  readonly thirds: boolean;
  readonly smoothPreview: boolean;
  readonly freeCamera: boolean;
  readonly workspace: AnimateWorkspace;
  readonly deskOrder: DeskOrder;
  readonly deskStack: DeskStack;
  readonly leftStack: LeftStack;
  readonly phoneStack: PhoneStack;
  readonly phoneDockPx: number | null;
  readonly toolMode: TimelineTool;
  readonly pick: AnimatePick | null;
  readonly focus: LibraryFocus | null;
  readonly pathEditor: boolean;
  readonly playRate: number;
};

export const PLAY_RATES: readonly number[] = [0.25, 0.5, 1, 2, 4];
export const FRAME_SECONDS = 1 / 60;

export const MIN_PX_PER_SECOND = 24;
export const MAX_PX_PER_SECOND = 400;
export const ZOOM_STEP = 1.35;
const DEFAULT_PX_PER_SECOND = 90;
const MS_PER_SECOND = 1000;

export const useAnimate = create<AnimateState>(() => ({
  open: false,
  ready: false,
  playing: false,
  playMs: 0,
  lengthMs: 0,
  pxPerSecond: DEFAULT_PX_PER_SECOND,
  viewWidth: 0,
  snap: true,
  thirds: false,
  smoothPreview: true,
  freeCamera: false,
  workspace: 'scene',
  deskOrder: 'left-tools',
  deskStack: 'stage-top',
  leftStack: 'tools-top',
  phoneStack: 'stage-top',
  phoneDockPx: null,
  toolMode: 'select',
  pick: null,
  focus: null,
  pathEditor: false,
  playRate: 1,
}));

export function stepPlayRate(direction: 1 | -1): void {
  const { playRate } = useAnimate.getState();
  const index = PLAY_RATES.indexOf(playRate);
  const next = PLAY_RATES[Math.min(PLAY_RATES.length - 1, Math.max(0, (index < 0 ? PLAY_RATES.indexOf(1) : index) + direction))];
  if (next !== playRate) useAnimate.setState({ playRate: next });
}

export function seekToFrame(seconds: number): void {
  seekAnimate(Math.round(seconds / FRAME_SECONDS) * FRAME_SECONDS * MS_PER_SECOND);
}

export function patchAnimate(patch: Partial<AnimateState>): void {
  useAnimate.setState(patch);
}

export function closeAnimate(): void {
  useAnimate.setState({
    open: false,
    ready: false,
    playing: false,
    pick: null,
    focus: null,
    pathEditor: false,
  });
}

export function seekAnimate(ms: number): void {
  const { lengthMs } = useAnimate.getState();
  useAnimate.setState({ playMs: Math.min(Math.max(0, ms), lengthMs) });
}

export function togglePlay(): void {
  const { playing, playMs, lengthMs } = useAnimate.getState();
  if (playing) {
    useAnimate.setState({ playing: false });
    return;
  }
  useAnimate.setState({
    playing: true,
    playMs: playMs >= lengthMs - 1 ? 0 : playMs,
  });
}

export function zoomBy(factor: number): void {
  const { pxPerSecond } = useAnimate.getState();
  useAnimate.setState({
    pxPerSecond: Math.min(MAX_PX_PER_SECOND, Math.max(MIN_PX_PER_SECOND, pxPerSecond * factor)),
  });
}

export function zoomToFit(headerWidth: number): void {
  const { viewWidth, lengthMs } = useAnimate.getState();
  const seconds = lengthMs / MS_PER_SECOND;
  if (seconds <= 0 || viewWidth <= headerWidth) return;
  useAnimate.setState({
    pxPerSecond: Math.min(MAX_PX_PER_SECOND, Math.max(MIN_PX_PER_SECOND, (viewWidth - headerWidth - 24) / seconds)),
  });
}

export function snapSeconds(seconds: number): number {
  const step = useAnimate.getState().snap ? 10 : 100;
  return Math.round(seconds * step) / step;
}

export function playSeconds(): number {
  return useAnimate.getState().playMs / MS_PER_SECOND;
}
