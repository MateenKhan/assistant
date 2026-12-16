import { create } from 'zustand';
import { FORMER_MUSIC_HOME_ROW, soundRowsOfOlderFilm } from './sound-rows';

export type TrackKind = 'camera' | 'video' | 'text' | 'overlay' | 'audio';

export const TRACK_KINDS: readonly TrackKind[] = ['camera', 'video', 'text', 'overlay', 'audio'];

const ROW_KEY_BEFORE_CAMERA_TRACKS = 'camera';
const MUSIC_ROWS_OF_A_FILM_WITHOUT_TRACKS: readonly string[] = [FORMER_MUSIC_HOME_ROW];

type TrackOrder = Readonly<Record<TrackKind, readonly string[]>>;

type TracksState = {
  readonly order: TrackOrder;
  readonly assigned: Readonly<Record<string, string>>;
  readonly rows?: readonly string[];
  readonly muted?: Readonly<Record<string, boolean>>;
  readonly locked?: Readonly<Record<string, boolean>>;
  readonly hidden?: Readonly<Record<string, boolean>>;
};

export type SavedTracks = TracksState;

function firstTrackId(kind: TrackKind): string {
  return `${kind}-1`;
}

function freshOrder(): TrackOrder {
  return {
    camera: [firstTrackId('camera')],
    video: [firstTrackId('video')],
    text: [firstTrackId('text')],
    overlay: [firstTrackId('overlay')],
    audio: [firstTrackId('audio')],
  };
}

export const useTracks = create<TracksState>(() => ({
  order: freshOrder(),
  assigned: {},
}));

export function trackIdsOf(kind: TrackKind): readonly string[] {
  return useTracks.getState().order[kind];
}

export function kindOfTrack(trackId: string): TrackKind | null {
  const { order } = useTracks.getState();
  return TRACK_KINDS.find((kind) => order[kind].includes(trackId)) ?? null;
}

export function trackOfClip(state: TracksState, homeKind: TrackKind, clipId: string): string {
  const assigned = state.assigned[clipId];
  const known = assigned !== undefined && TRACK_KINDS.some((kind) => state.order[kind].includes(assigned));
  return known ? assigned : state.order[homeKind][0];
}

export function trackIndex(kind: TrackKind, trackId: string): number {
  return useTracks.getState().order[kind].indexOf(trackId);
}

function unusedId(kind: TrackKind, order: TrackOrder): string {
  let number = order[kind].length + 1;
  while (order[kind].includes(`${kind}-${number}`)) number += 1;
  return `${kind}-${number}`;
}

function putBeside(list: readonly string[], id: string, besideId: string, stepsAfter: number): readonly string[] {
  const at = list.indexOf(besideId);
  return at < 0 ? [...list, id] : [...list.slice(0, at + stepsAfter), id, ...list.slice(at + stepsAfter)];
}

function addTrackBeside(kind: TrackKind, besideId: string, stepsAfter: number): string {
  const { order, rows } = useTracks.getState();
  const id = unusedId(kind, order);
  useTracks.setState({
    order: { ...order, [kind]: putBeside(order[kind], id, besideId, stepsAfter) },
    ...(rows?.includes(besideId) ? { rows: putBeside(rows, id, besideId, stepsAfter) } : {}),
  });
  return id;
}

export function addTrackBelow(kind: TrackKind, afterId: string): string {
  return addTrackBeside(kind, afterId, 1);
}

export function addTrackAbove(kind: TrackKind, beforeId: string): string {
  return addTrackBeside(kind, beforeId, 0);
}

export function removeTrack(kind: TrackKind, trackId: string): string | null {
  const { order, assigned } = useTracks.getState();
  const list = order[kind];
  const at = list.indexOf(trackId);
  if (at < 0 || list.length < 2) return null;
  const heir = list[at === 0 ? 1 : at - 1];
  const moved = Object.fromEntries(Object.entries(assigned).map(([clipId, track]) => [clipId, track === trackId ? heir : track]));
  useTracks.setState({
    order: { ...order, [kind]: list.filter((id) => id !== trackId) },
    assigned: moved,
  });
  return heir;
}

export function lastTrackOf(kind: TrackKind): string {
  const list = useTracks.getState().order[kind];
  return list[list.length - 1];
}

export function assignClip(clipId: string, trackId: string): void {
  useTracks.setState((state) => ({
    assigned: { ...state.assigned, [clipId]: trackId },
  }));
}

export function savedTracks(): SavedTracks {
  const state = useTracks.getState();
  const rows = state.rows && state.rows.length > 0 ? { rows: state.rows } : {};
  return { order: state.order, assigned: state.assigned, ...rows };
}

function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((each) => typeof each === 'string');
}

type RestoredOrder = { readonly order: TrackOrder; readonly former: readonly string[] };

function restoredOrder(value: unknown): RestoredOrder {
  const fresh = freshOrder();
  const given = typeof value === 'object' && value !== null ? (value as Readonly<Record<string, unknown>>) : null;
  const pick = (kind: TrackKind): readonly string[] => {
    const list = given?.[kind];
    return isStringList(list) && list.length > 0 ? list : fresh[kind];
  };
  const music = given === null ? MUSIC_ROWS_OF_A_FILM_WITHOUT_TRACKS : given.music;
  const sound = isStringList(music) && music.length > 0 ? soundRowsOfOlderFilm(pick('audio'), music) : { rows: pick('audio'), former: [] };
  return {
    order: { camera: pick('camera'), video: pick('video'), text: pick('text'), overlay: pick('overlay'), audio: sound.rows },
    former: sound.former,
  };
}

function restoredRows(value: unknown): readonly string[] | null {
  if (!isStringList(value) || value.length === 0) return null;
  return value.map((key) => (key === ROW_KEY_BEFORE_CAMERA_TRACKS ? firstTrackId('camera') : key));
}

function restoredAssigned(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

export function restoreTracks(data: unknown): readonly string[] {
  const known = typeof data === 'object' && data !== null;
  const given = known ? (data as { readonly order?: unknown; readonly assigned?: unknown; readonly rows?: unknown }) : {};
  const rows = restoredRows(given.rows);
  const { order, former } = restoredOrder(known ? (given.order ?? {}) : null);
  useTracks.setState(
    {
      order,
      assigned: restoredAssigned(given.assigned),
      ...(rows ? { rows } : {}),
    },
    true,
  );
  return former;
}

export function orderedRows(natural: readonly string[], saved: readonly string[] | undefined): string[] {
  if (!saved || saved.length === 0) return [...natural];
  const present = new Set(natural);
  const result = saved.filter((key) => present.has(key));
  const placed = new Set(result);
  natural.forEach((key, index) => {
    if (placed.has(key)) return;
    const before = natural
      .slice(0, index)
      .reverse()
      .find((one) => placed.has(one));
    result.splice(before === undefined ? 0 : result.indexOf(before) + 1, 0, key);
    placed.add(key);
  });
  return result;
}

export function moveRow(natural: readonly string[], key: string, beforeKey: string | null): void {
  const state = useTracks.getState();
  const rows = orderedRows(natural, state.rows).filter((one) => one !== key);
  const at = beforeKey === null ? rows.length : rows.indexOf(beforeKey);
  rows.splice(at < 0 ? rows.length : at, 0, key);
  const inRows = (kind: TrackKind): readonly string[] => {
    const ids = state.order[kind];
    const placedIds = rows.filter((one) => ids.includes(one));
    return [...placedIds, ...ids.filter((one) => !placedIds.includes(one))];
  };
  const order: TrackOrder = {
    camera: inRows('camera'),
    video: inRows('video'),
    text: inRows('text'),
    overlay: inRows('overlay'),
    audio: inRows('audio'),
  };
  useTracks.setState({ rows, order });
}

export function toggleTrackMuted(trackId: string): void {
  useTracks.setState((state) => ({
    muted: { ...state.muted, [trackId]: !state.muted?.[trackId] },
  }));
}

export function toggleTrackLocked(trackId: string): void {
  useTracks.setState((state) => ({
    locked: { ...state.locked, [trackId]: !state.locked?.[trackId] },
  }));
}

export function toggleTrackHidden(trackId: string): void {
  useTracks.setState((state) => ({
    hidden: { ...state.hidden, [trackId]: !state.hidden?.[trackId] },
  }));
}
