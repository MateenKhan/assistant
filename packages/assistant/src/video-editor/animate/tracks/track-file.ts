import { useComposer } from '../../packages/composer';
import { useAnimateAudio } from '../rows/audio-store';
import { useVideoClips } from '../video-clips';
import { composedRowOf, withoutEmptyFormerRows } from './sound-rows';
import { assignClip, restoreTracks, type SavedTracks, savedTracks, trackOfClip, useTracks } from './track-store';

const RESTORED_PREFIX = 'video-restored-';

export type SavedTrackLayout = SavedTracks & {
  readonly videoByIndex: readonly string[];
};

let pendingVideo: readonly string[] = [];
let stopWatching: (() => void) | null = null;

export function savedTrackLayout(): SavedTrackLayout {
  const saved = savedTracks();
  const state = useTracks.getState();
  const videoByIndex = useVideoClips.getState().clips.map((clip) => trackOfClip(state, 'video', clip.id));
  return { ...saved, videoByIndex };
}

function restoredIndex(clipId: string): number | null {
  if (!clipId.startsWith(RESTORED_PREFIX)) return null;
  const index = Number(clipId.slice(clipId.lastIndexOf('-') + 1));
  return Number.isInteger(index) ? index : null;
}

function assignRestored(): void {
  for (const clip of useVideoClips.getState().clips) {
    const index = restoredIndex(clip.id);
    const trackId = index === null ? undefined : pendingVideo[index];
    if (trackId && useTracks.getState().assigned[clip.id] !== trackId) assignClip(clip.id, trackId);
  }
}

let formerSoundRows: readonly string[] = [];

function dropEmptyFormerSoundRows(former: readonly string[]): void {
  const state = useTracks.getState();
  const holding = new Set(useAnimateAudio.getState().clips.map((clip) => trackOfClip(state, 'audio', clip.id)));
  for (const piece of useComposer.getState().tracks) holding.add(composedRowOf(state.order.audio, piece.rowId));
  const audio = withoutEmptyFormerRows(state.order.audio, new Set(former), (rowId) => holding.has(rowId));
  if (audio.length === state.order.audio.length) return;
  const kept = new Set(audio);
  const dropped = new Set(state.order.audio.filter((rowId) => !kept.has(rowId)));
  useTracks.setState({
    order: { ...state.order, audio },
    ...(state.rows ? { rows: state.rows.filter((key) => !dropped.has(key)) } : {}),
  });
}

export function tidySoundRowsOfOlderFilm(): void {
  const former = formerSoundRows;
  formerSoundRows = [];
  if (former.length > 0) dropEmptyFormerSoundRows(former);
}

export function restoreTrackLayout(data: unknown): void {
  formerSoundRows = restoreTracks(data);
  const given = typeof data === 'object' && data !== null ? data : {};
  const list = (given as { readonly videoByIndex?: unknown }).videoByIndex;
  pendingVideo = Array.isArray(list) ? list.filter((each): each is string => typeof each === 'string') : [];
  stopWatching?.();
  stopWatching = pendingVideo.length > 0 ? useVideoClips.subscribe(assignRestored) : null;
}
