import styles from '../animate/animate-view.module.css';
import { AnimateFilmFile } from '../animate/AnimateFilmFile';
import { AnimateMediaRows } from '../animate/AnimateMediaRows';
import { useAnimateHistory } from '../animate/animate-history';
import {
  patchAnimate,
  seekAnimate,
  seekToFrame,
  snapSeconds,
  togglePlay,
  useAnimate,
  ZOOM_STEP,
  zoomBy,
  zoomToFit,
} from '../animate/animate-store';
import { BEAT_SNAP_MS } from '../animate/rows/beats-store';
import { RateControl } from '../animate/rows/RateControl';
import { splitSelectedSoundAt, useSelectedSoundSplitReady } from '../animate/sound/split-picked';
import { beatTimesMs } from '../animate/tracks/beat-grid';
import { deleteSelectedClip } from '../animate/tracks/clip-clipboard';
import { ANIMATE_CLIP_DRAG } from '../animate/tracks/clip-landing';
import { useClipSelected } from '../animate/tracks/clip-selection';
import { useFilmBeatLinesMs } from '../animate/tracks/film-beat-lines';
import { ANIMATE_ROW_DRAG } from '../animate/tracks/row-order';
import { clipEdgesMs } from '../animate/tracks/snap-targets';
import { TimelineClipMenu } from '../animate/tracks/TimelineClipMenu';
import tracksStyles from '../animate/tracks/tracks.module.css';
import { useFileDrop } from '../animate/tracks/use-file-drop';
import { usePhoneLayout } from '../components/tree/coarse-pointer';
import { padKeyOf, patchComposerUi } from '../packages/composer';
import { setTimelineHost, type TimelineClasses, type TimelineHost, type TimelineViewStore } from '../packages/timeline';

const MS_PER_SECOND = 1000;
const TAIL_SECONDS = 2;
const START_EDGE: readonly number[] = [0];
const SCRUB_STOP = '[role="menu"], [data-testid^="animate-keyframe-"], [data-testid^="animate-volume-line"]';

type AnimatePatch = Parameters<typeof patchAnimate>[0];

const VIEW: TimelineViewStore = {
  use: (select) => useAnimate(select),
  get: () => useAnimate.getState(),
  patch: (patch) => patchAnimate(patch as AnimatePatch),
  subscribe: (listener) => useAnimate.subscribe(listener),
};

const CLASSES: TimelineClasses = {
  timeline: styles.timeline,
  timelineInner: styles.timelineInner,
  row: styles.row,
  laneHeader: styles.laneHeader,
  track: styles.track,
  ruler: styles.ruler,
  tick: styles.tick,
  block: styles.block,
  blockEdge: styles.blockEdge,
  blockEdgeStart: styles.blockEdgeStart,
  blockSwatch: styles.blockSwatch,
  blockText: styles.blockText,
  blockTitle: styles.blockTitle,
  blockDetail: styles.blockDetail,
  snapGuide: styles.snapGuide,
  playLine: styles.playLine,
  beatLayer: tracksStyles.beatLayer,
  beatLine: tracksStyles.beatLine,
  toolbar: styles.toolbar,
  playButton: styles.playButton,
  time: styles.time,
  toolGroup: styles.toolGroup,
  toolDivider: styles.toolDivider,
  toolSpace: styles.toolSpace,
};

function useEndSeconds(): number {
  const lengthMs = useAnimate((state) => state.lengthMs);
  return lengthMs / MS_PER_SECOND + TAIL_SECONDS;
}

function useSplitReady(): boolean {
  return useSelectedSoundSplitReady(useAnimate((state) => state.playMs));
}

function splitAtPlayLine(): void {
  splitSelectedSoundAt(useAnimate.getState().playMs);
}

function useBody(root: Parameters<TimelineHost['useBody']>[0], desktop: boolean): void {
  useFileDrop(root, desktop);
  useAnimateHistory();
}

function ToolbarEnd(): JSX.Element {
  return <AnimateFilmFile />;
}

const VIDEO_TIMELINE_HOST: TimelineHost = {
  view: VIEW,
  moves: {
    seekToFrame,
    seekMs: seekAnimate,
    togglePlay,
    zoomBy,
    zoomToFit,
    snapSeconds,
    zoomStep: ZOOM_STEP,
  },
  classes: CLASSES,
  usePhone: usePhoneLayout,
  useEdgeTargets: () => START_EDGE,
  useEndSeconds,
  useBody,
  useBeatLinesMs: useFilmBeatLinesMs,
  Rows: AnimateMediaRows,
  RulerArt: null,
  Overlay: TimelineClipMenu,
  scrubStop: SCRUB_STOP,
  snap: { edgesMs: clipEdgesMs, beatsMs: beatTimesMs, gapMs: BEAT_SNAP_MS },
  edits: {
    removeSelection: () => {
      if (!deleteSelectedClip()) patchAnimate({ pick: null });
    },
    useSelected: useClipSelected,
    useSplitReady,
    split: splitAtPlayLine,
    duplicate: null,
    undo: null,
    redo: null,
    copy: null,
    cut: null,
    paste: null,
    escape: () => patchComposerUi({ selectedTrackId: null }),
    ownsKey: (event) => padKeyOf(event) >= 0,
  },
  toolbar: { Rate: RateControl, EditExtra: null, End: ToolbarEnd },
  splitLabel: 'Split at the play line',
  clipDrag: ANIMATE_CLIP_DRAG,
  rowDrag: ANIMATE_ROW_DRAG,
};

export function installVideoTimeline(): void {
  setTimelineHost(VIDEO_TIMELINE_HOST);
}
