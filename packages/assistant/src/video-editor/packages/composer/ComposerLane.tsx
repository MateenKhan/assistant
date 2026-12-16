import { type CSSProperties, type MouseEvent, memo, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { timelineHost } from '../timeline';
import styles from './composer.module.css';
import { followFilm } from './composer-engine';
import {
  type ComposerNote,
  type ComposerTrack,
  type CustomInstrument,
  type FavouriteKit,
  MS_PER_SECOND,
  NOTE_LEVEL_AS_PLAYED,
  noteLevel,
  PADS_PER_INSTRUMENT,
} from './composer-model';
import { changeTrack, nextNoteId, type PieceTrimGrip, splitTrack, type TrimEdge, trimGripOf, useComposer } from './composer-store';
import { patchComposerUi, useComposerUi } from './composer-ui';
import { composerHost } from './host-port';
import { useComposerHost } from './host-scope';
import { FAVOURITES_INSTRUMENT, familyColour, type InstrumentRow, instrumentRow, padShade } from './instruments';

const DOUBLE_TAP_MS = 320;
const MAX_REPEATS_DRAWN = 48;
const NOTE_INSET_PX = 4;
const LOOP_MAGNET_PX = 10;
const LOOP_COUNT_DECIMALS = 1;
const NOTE_DRAG_LOCK_PX = 4;
const NOTE_LEVEL_PER_PX = 0.02;
const PERCENT = 100;
const NO_LENGTH_MS = 0;

type Grab =
  | { readonly kind: 'body'; readonly x: number; readonly startMs: number }
  | { readonly kind: 'trim'; readonly x: number; readonly edge: TrimEdge; readonly edgeMs: number; readonly grip: PieceTrimGrip }
  | {
      readonly kind: 'note';
      readonly x: number;
      readonly y: number;
      readonly id: number;
      readonly atMs: number;
      readonly level: number;
      axis: 'time' | 'level' | null;
    };

function withLevel(note: ComposerNote, level: number): ComposerNote {
  const { level: _before, ...rest } = note;
  return level === NOTE_LEVEL_AS_PLAYED ? rest : { ...rest, level };
}

function rowOf(instrument: string, customs: readonly CustomInstrument[]): InstrumentRow {
  return instrumentRow(instrument, customs.find((one) => one.id === instrument)?.name);
}

function noteColours(instrument: string, kit: FavouriteKit | undefined, customs: readonly CustomInstrument[]): readonly string[] {
  const row = rowOf(instrument, customs);
  return Array.from({ length: PADS_PER_INSTRUMENT }, (_, pad) => {
    const slot = instrument === FAVOURITES_INSTRUMENT ? kit?.[pad] : null;
    return slot ? familyColour(rowOf(slot.instrument, customs)) : padShade(row, pad);
  });
}

function noteTop(pad: number): string {
  return `calc(${NOTE_INSET_PX}px + (100% - ${NOTE_INSET_PX * 2 + 4}px) * ${(1 - pad / (PADS_PER_INSTRUMENT - 1)).toFixed(3)})`;
}

const GuideNotes = memo(function GuideNotes({
  trackId,
  guide,
  pixelsPerSecond,
}: Readonly<{ trackId: string; guide: readonly ComposerNote[]; pixelsPerSecond: number }>): JSX.Element {
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  return (
    <span className={styles.guide} data-testid={`composer-guide-${trackId}`} data-guide-notes={String(guide.length)}>
      {guide.map((note) => (
        <span
          key={note.id}
          className={styles.guideNote}
          data-guide-note={note.id}
          style={
            {
              left: toPx(note.atMs),
              top: noteTop(note.pad),
              '--hold': note.holdMs === undefined ? undefined : `${toPx(note.holdMs)}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
});

function TrackStrip({
  track,
  pixelsPerSecond,
  picked,
  ownDrag,
}: Readonly<{
  track: ComposerTrack;
  pixelsPerSecond: number;
  picked: boolean;
  ownDrag: boolean;
}>): JSX.Element {
  const customs = useComposer((state) => state.customs);
  const row = instrumentRow(track.instrument, customs.find((one) => one.id === track.instrument)?.name);
  const colours = useMemo(() => noteColours(track.instrument, track.kit, customs), [track.instrument, track.kit, customs]);
  const LaneArt = useComposerHost().TrackLaneArt;
  const grab = useRef<Grab | null>(null);
  const [levelling, setLevelling] = useState<number | null>(null);
  const levelled = levelling === null ? undefined : track.notes.find((one) => one.id === levelling);
  const lastTap = useRef({ at: 0, x: 0 });
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  const toMs = (px: number): number => (px / pixelsPerSecond) * MS_PER_SECOND;
  const holdWidth = (holdMs: number | undefined): string | undefined => (holdMs === undefined ? undefined : `${toPx(holdMs)}px`);
  const repeats = Math.min(MAX_REPEATS_DRAWN, Math.max(1, Math.ceil(track.lengthMs / track.loopMs)));
  const pick = (): void => {
    if (useComposerUi.getState().selectedTrackId !== track.id)
      patchComposerUi({
        selectedTrackId: track.id,
        octave: track.octave,
        tempo: track.bpm,
      });
  };
  const doubleTap = (event: PointerEvent<HTMLElement>): boolean => {
    const now = event.timeStamp;
    const twice = now - lastTap.current.at < DOUBLE_TAP_MS && Math.abs(event.clientX - lastTap.current.x) < 12;
    lastTap.current = { at: twice ? 0 : now, x: event.clientX };
    return twice;
  };
  const onBodyDown = (event: PointerEvent<HTMLDivElement>): void => {
    event.stopPropagation();
    pick();
    const rect = event.currentTarget.getBoundingClientRect();
    const localMs = toMs(event.clientX - rect.left);
    if (timelineHost().view.get().toolMode === 'razor') {
      splitTrack(track.id, track.startMs + localMs);
      return;
    }
    if (doubleTap(event) && localMs < track.loopMs) {
      const share = 1 - (event.clientY - rect.top - NOTE_INSET_PX) / Math.max(1, rect.height - NOTE_INSET_PX * 2);
      const pad = Math.min(PADS_PER_INSTRUMENT - 1, Math.max(0, Math.round(share * (PADS_PER_INSTRUMENT - 1))));
      changeTrack(track.id, (one) => ({
        ...one,
        notes: [...one.notes, { id: nextNoteId(one), pad, atMs: localMs }],
      }));
      return;
    }
    if (!ownDrag) return;
    grab.current = { kind: 'body', x: event.clientX, startMs: track.startMs };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onTrimDown = (event: PointerEvent<HTMLSpanElement>, edge: TrimEdge): void => {
    event.stopPropagation();
    pick();
    const grip = trimGripOf(track.id, edge);
    if (!grip) return;
    const edgeMs = edge === 'start' ? grip.startMs : grip.startMs + grip.lengthMs;
    grab.current = { kind: 'trim', x: event.clientX, edge, edgeMs, grip };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onGripTap = (event: MouseEvent<HTMLSpanElement>): void => event.stopPropagation();
  const onStartGripDown = (event: PointerEvent<HTMLSpanElement>): void => onTrimDown(event, 'start');
  const onEndGripDown = (event: PointerEvent<HTMLSpanElement>): void => onTrimDown(event, 'end');
  const wholeLoopsDeltaMs = (lengthMs: number, deltaMs: number): number | null => {
    const loops = Math.round((lengthMs + deltaMs) / track.loopMs);
    if (loops < 1) return null;
    const wholeMs = loops * track.loopMs;
    return Math.abs(toPx(lengthMs + deltaMs - wholeMs)) <= LOOP_MAGNET_PX ? wholeMs - lengthMs : null;
  };
  const trimDeltaMs = (now: Extract<Grab, { kind: 'trim' }>, deltaMs: number): number => {
    const magnetMs = now.edge === 'end' ? wholeLoopsDeltaMs(now.grip.lengthMs, deltaMs) : null;
    return magnetMs ?? composerHost().snapMoveMs?.(track.id, now.edgeMs, NO_LENGTH_MS, deltaMs) ?? deltaMs;
  };
  const onNoteDown = (event: PointerEvent<HTMLSpanElement>): void => {
    event.stopPropagation();
    pick();
    const id = Number(event.currentTarget.dataset.note);
    const note = track.notes.find((one) => one.id === id);
    if (!note) return;
    if (doubleTap(event)) {
      changeTrack(track.id, (one) => ({
        ...one,
        notes: one.notes.filter((each) => each.id !== id),
      }));
      return;
    }
    grab.current = {
      kind: 'note',
      x: event.clientX,
      y: event.clientY,
      id,
      atMs: note.atMs,
      level: note.level ?? NOTE_LEVEL_AS_PLAYED,
      axis: null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent<HTMLElement>): void => {
    const now = grab.current;
    if (!now) return;
    const deltaMs = toMs(event.clientX - now.x);
    if (now.kind === 'body')
      changeTrack(track.id, (one) => ({
        ...one,
        startMs: Math.max(0, now.startMs + (composerHost().snapMoveMs?.(track.id, now.startMs, one.lengthMs, deltaMs) ?? deltaMs)),
      }));
    else if (now.kind === 'trim') now.grip.trimBy(trimDeltaMs(now, deltaMs));
    else {
      const acrossPx = event.clientX - now.x;
      const upPx = now.y - event.clientY;
      if (now.axis === null) {
        if (Math.max(Math.abs(acrossPx), Math.abs(upPx)) < NOTE_DRAG_LOCK_PX) return;
        now.axis = Math.abs(upPx) > Math.abs(acrossPx) ? 'level' : 'time';
        if (now.axis === 'level') setLevelling(now.id);
      }
      const atMs = now.axis === 'time' ? Math.min(track.loopMs - 1, Math.max(0, now.atMs + deltaMs)) : now.atMs;
      const level = now.axis === 'level' ? noteLevel(now.level + upPx * NOTE_LEVEL_PER_PX) : now.level;
      changeTrack(track.id, (one) => ({
        ...one,
        notes: one.notes.map((note) => (note.id === now.id ? withLevel({ ...note, atMs }, level) : note)),
      }));
    }
  };
  const onUp = (): void => {
    if (grab.current) composerHost().snapDone?.();
    grab.current = null;
    setLevelling(null);
  };
  return (
    <div
      className={styles.laneTrack}
      data-testid={`composer-lane-track-${track.id}`}
      data-picked={picked ? 'true' : 'false'}
      style={{ '--family': familyColour(row) } as CSSProperties}
    >
      <div
        className={styles.region}
        data-testid={`composer-region-${track.id}`}
        data-lane="composer"
        data-start-ms={String(Math.round(track.startMs))}
        data-length-ms={String(Math.round(track.lengthMs))}
        data-muted={track.muted ? 'true' : 'false'}
        style={{ left: toPx(track.startMs), width: toPx(track.lengthMs) }}
        onPointerDown={onBodyDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {LaneArt && <LaneArt track={track} widthPx={toPx(track.lengthMs)} />}
        <span className={styles.regionName}>{track.name}</span>
        {track.lengthMs > track.loopMs && (
          <span className={styles.loopLabel} style={{ left: toPx(track.loopMs) }} data-testid={`composer-loop-label-${track.id}`}>
            Loop ×{Number((track.lengthMs / track.loopMs).toFixed(LOOP_COUNT_DECIMALS))}
          </span>
        )}
        {Array.from({ length: repeats }, (_, round) => (
          <span key={round} className={styles.loopMark} style={{ left: toPx(round * track.loopMs) }} />
        ))}
        {track.guide && <GuideNotes trackId={track.id} guide={track.guide} pixelsPerSecond={pixelsPerSecond} />}
        {Array.from({ length: repeats }, (_, round) =>
          track.notes.map((note) =>
            round === 0 ? (
              <span
                key={note.id}
                className={styles.note}
                data-note={note.id}
                data-scrub-stop="true"
                data-testid={`composer-note-${track.id}-${note.id}`}
                data-hold-ms={note.holdMs === undefined ? undefined : String(note.holdMs)}
                style={
                  {
                    left: toPx(note.atMs),
                    top: noteTop(note.pad),
                    background: colours[note.pad],
                    '--hold': holdWidth(note.holdMs),
                    '--level': note.level ?? NOTE_LEVEL_AS_PLAYED,
                  } as CSSProperties
                }
                onPointerDown={onNoteDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
              />
            ) : (
              <span
                key={`${round}-${note.id}`}
                className={styles.noteEcho}
                style={
                  {
                    left: toPx(round * track.loopMs + note.atMs),
                    top: noteTop(note.pad),
                    background: colours[note.pad],
                    '--hold': holdWidth(note.holdMs),
                    '--level': note.level ?? NOTE_LEVEL_AS_PLAYED,
                  } as CSSProperties
                }
              />
            ),
          ),
        )}
        {levelled && (
          <span
            className={styles.noteLevel}
            style={{ left: toPx(levelled.atMs), top: noteTop(levelled.pad) }}
            data-testid={`composer-note-level-${track.id}`}
          >
            {Math.round((levelled.level ?? NOTE_LEVEL_AS_PLAYED) * PERCENT)}%
          </span>
        )}
      </div>
      <span
        className={styles.trimStartEdge}
        data-testid={`composer-trim-start-${track.id}`}
        data-edge="start"
        data-muted={track.muted ? 'true' : 'false'}
        aria-label="Drag to trim the start"
        style={{ left: toPx(track.startMs) }}
        onClick={onGripTap}
        onPointerDown={onStartGripDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <span
        className={styles.repeatEdge}
        data-testid={`composer-repeat-${track.id}`}
        data-edge="end"
        data-muted={track.muted ? 'true' : 'false'}
        aria-label="Drag to trim or repeat the loop"
        style={{ left: toPx(track.startMs + track.lengthMs) }}
        onClick={onGripTap}
        onPointerDown={onEndGripDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
    </div>
  );
}

export type ComposerLaneProps = {
  readonly pixelsPerSecond: number;
  readonly rowId?: string;
  readonly home?: boolean;
  readonly knownRows?: readonly string[];
  readonly ownDrag?: boolean;
};

function drawnOnRow(
  tracks: readonly ComposerTrack[],
  rowId: string | undefined,
  home: boolean,
  knownRows: readonly string[] | undefined,
): readonly ComposerTrack[] {
  if (rowId === undefined && !home) return tracks;
  return tracks.filter((track) => {
    if (track.rowId !== undefined && track.rowId === rowId) return true;
    if (!home) return false;
    return track.rowId === undefined || !(knownRows ?? []).includes(track.rowId);
  });
}

export default function ComposerLane({
  pixelsPerSecond,
  rowId,
  home = false,
  knownRows,
  ownDrag = true,
}: Readonly<ComposerLaneProps>): JSX.Element {
  const allTracks = useComposer((state) => state.tracks);
  const tracks = useMemo(() => drawnOnRow(allTracks, rowId, home, knownRows), [allTracks, rowId, home, knownRows]);
  const selectedTrackId = useComposerUi((state) => state.selectedTrackId);
  const shown = useComposerUi((state) => state.shown);
  useEffect(followFilm, []);
  return (
    <div className={styles.lane} data-testid="composer-lane" data-tracks={String(tracks.length)} data-active={shown ? 'true' : 'false'}>
      {tracks.map((track) => (
        <TrackStrip
          key={track.id}
          track={track}
          pixelsPerSecond={pixelsPerSecond}
          picked={track.id === selectedTrackId}
          ownDrag={ownDrag}
        />
      ))}
    </div>
  );
}
