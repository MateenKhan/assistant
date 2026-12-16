import { lazy, type RefObject, Suspense } from 'react';
import styles from '../animate/animate-view.module.css';
import { redoAnimate, undoAnimate, useAnimateHistory } from '../animate/animate-history';
import { patchAnimate, seekAnimate, seekToFrame, snapSeconds, useAnimate, ZOOM_STEP, zoomBy, zoomToFit } from '../animate/animate-store';
import { useAnimateAudio } from '../animate/rows/audio-store';
import { SoundRowLane } from '../animate/SoundRowLane';
import { splitSelectedSoundAt, useSelectedSoundSplitReady } from '../animate/sound/split-picked';
import { copySelectedClip, cutSelectedClip, deleteSelectedClip, hasSelectedClip, pasteCopiedClip } from '../animate/tracks/clip-clipboard';
import { ANIMATE_CLIP_DRAG } from '../animate/tracks/clip-landing';
import { useClipSelected } from '../animate/tracks/clip-selection';
import { ANIMATE_ROW_DRAG } from '../animate/tracks/row-order';
import { clipEdgesMs } from '../animate/tracks/snap-targets';
import { isTrackKind, TrackLaneRow, TrackRows } from '../animate/tracks/TrackRows';
import tracksStyles from '../animate/tracks/tracks.module.css';
import { usePhoneLayout } from '../components/tree/coarse-pointer';
import { padKeyOf, patchComposerUi, useComposerUi } from '../packages/composer';
import { tutorialShowing } from '../packages/composer/tutorial-store';
import {
  setTimelineHost,
  type TimelineClasses,
  type TimelineHost,
  type TimelineRowsProps,
  type TimelineViewStore,
} from '../packages/timeline';
import { HistoryButtons } from './HistoryButtons';
import { toggleComposerPlay } from './play-end';

const MS_PER_SECOND = 1000;
const TAIL_SECONDS = 2;
const HISTORY_KEYS: ReadonlySet<string> = new Set(['z', 'y']);
const NO_BEATS: readonly number[] = [];
const SCRUB_STOP = '[role="menu"], [data-testid^="animate-volume-line"]';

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

const SOUND_ROWS = [{ lane: 'audio' as const, label: 'Sound', Lane: SoundRowLane }];

function SoundRows({ px, shows }: TimelineRowsProps): JSX.Element {
  return (
    <>
      {SOUND_ROWS.map(({ lane, label, Lane }) =>
        isTrackKind(lane) && !shows(lane) ? (
          <TrackRows key={lane} kind={lane}>
            {() => (
              <TrackLaneRow
                lane={lane}
                label={label}
                rowClassName={`${styles.row} ${styles.laneRow} ${styles.laneThin}`}
                trackClassName={styles.track}
                Lane={Lane}
                pixelsPerSecond={px}
              />
            )}
          </TrackRows>
        ) : (
          <div
            key={lane}
            className={`${styles.row} ${styles.laneRow} ${styles.laneThin}`}
            data-testid={`animate-lane-${lane}`}
            style={shows(lane)}
          >
            <div className={styles.laneHeader}>
              <span>{label}</span>
            </div>
            <div className={styles.track}>
              <Lane pixelsPerSecond={px} />
            </div>
          </div>
        ),
      )}
    </>
  );
}

const LazyOverlay = lazy(() => import('./TimelineOverlay'));

function LazyTimelineOverlay({ rootRef }: Readonly<{ rootRef: RefObject<HTMLDivElement> }>): JSX.Element {
  return (
    <Suspense fallback={null}>
      <LazyOverlay rootRef={rootRef} />
    </Suspense>
  );
}

function useHasSelection(): boolean {
  const track = useComposerUi((state) => state.selectedTrackId !== null);
  return useClipSelected() || track;
}

function pasteCopied(): void {
  pasteCopiedClip(useAnimate.getState().playMs / MS_PER_SECOND);
}

function clearSelected(): boolean {
  const had = hasSelectedClip();
  patchComposerUi({ selectedTrackId: null });
  useAnimateAudio.setState({ selectedId: null });
  return had;
}

function isHistoryKey(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && HISTORY_KEYS.has(event.key.toLowerCase());
}

function useEndSeconds(): number {
  const lengthMs = useAnimate((state) => state.lengthMs);
  return lengthMs / MS_PER_SECOND + TAIL_SECONDS;
}

const STANDALONE_TIMELINE_HOST: TimelineHost = {
  view: VIEW,
  moves: {
    seekToFrame,
    seekMs: seekAnimate,
    togglePlay: toggleComposerPlay,
    zoomBy,
    zoomToFit,
    snapSeconds,
    zoomStep: ZOOM_STEP,
  },
  classes: CLASSES,
  usePhone: usePhoneLayout,
  useEdgeTargets: () => NO_BEATS,
  useEndSeconds,
  useBody: () => useAnimateHistory(),
  useBeatLinesMs: () => NO_BEATS,
  Rows: SoundRows,
  RulerArt: null,
  Overlay: LazyTimelineOverlay,
  scrubStop: SCRUB_STOP,
  snap: { edgesMs: clipEdgesMs, beatsMs: () => NO_BEATS, gapMs: 120 },
  edits: {
    removeSelection: () => void deleteSelectedClip(),
    useSelected: useHasSelection,
    useSplitReady: () => useSelectedSoundSplitReady(useAnimate((state) => state.playMs)),
    split: () => {
      splitSelectedSoundAt(useAnimate.getState().playMs);
    },
    duplicate: null,
    undo: () => void undoAnimate(),
    redo: () => void redoAnimate(),
    deselect: clearSelected,
    copy: () => void copySelectedClip(),
    cut: () => void cutSelectedClip(),
    paste: pasteCopied,
    escape: () => void clearSelected(),
    ownsKey: (event) => padKeyOf(event) >= 0 || isHistoryKey(event) || escapeClosesTutorial(event),
  },
  toolbar: { Rate: HistoryButtons, EditExtra: null, End: null },
  splitLabel: 'Split at the play line',
  clipDrag: ANIMATE_CLIP_DRAG,
  rowDrag: ANIMATE_ROW_DRAG,
};

const CLOSE_KEY = 'Escape';

function escapeClosesTutorial(event: KeyboardEvent): boolean {
  return event.key === CLOSE_KEY && tutorialShowing();
}

export function installStandaloneTimeline(): void {
  setTimelineHost(STANDALONE_TIMELINE_HOST);
}
