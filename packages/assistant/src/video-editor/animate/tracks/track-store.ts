import { create } from 'zustand';
import { hostTrackRows } from './host-tracks';
import { FORMER_MUSIC_HOME_ROW, soundRowsOfOlderFilm } from './sound-rows';

export type TrackKind = string;

export const BUILT_IN_TRACK_KINDS: readonly TrackKind[] = ['video', 'text', 'overlay', 'audio'];

export function trackKinds(): readonly TrackKind[] {
  return [...hostTrackRows().map((row) => row.kind), ...BUILT_IN_TRACK_KINDS];
}

const ROW_KEY_BEFORE_FIRST_TRACKS = 'camera';
const FORMER_MUSIC_KEY = 'music';
const UNSEEN_ROWS = new Map<TrackKind, readonly string[]>();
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

export function rowsOf(order: TrackOrder, kind: TrackKind): readonly string[] {
  const listed = order[kind];
  if (listed) return listed;
  const unseen = UNSEEN_ROWS.get(kind) ?? [firstTrackId(kind)];
  UNSEEN_ROWS.set(kind, unseen);
  return unseen;
}

function freshOrder(): TrackOrder {
  return Object.fromEntries(trackKinds().map((kind) => [kind, [firstTrackId(kind)]]));
}

export const useTracks = create<TracksState>(() => ({
  order: freshOrder(),
  assigned: {},
}));

export function trackIdsOf(kind: TrackKind): readonly string[] {
  return rowsOf(useTracks.getState().order, kind);
}

export function kindOfTrack(trackId: string): TrackKind | null {
  const { order } = useTracks.getState();
  return trackKinds().find((kind) => rowsOf(order, kind).includes(trackId)) ?? null;
}

export function trackOfClip(state: TracksState, homeKind: TrackKind, clipId: string): string {
  const assigned = state.assigned[clipId];
  const known = assigned !== undefined && Object.values(state.order).some((list) => list.includes(assigned));
  return known ? assigned : rowsOf(state.order, homeKind)[0];
}

export function trackIndex(kind: TrackKind, trackId: string): number {
  return rowsOf(useTracks.getState().order, kind).indexOf(trackId);
}

function unusedId(kind: TrackKind, order: TrackOrder): string {
  const list = rowsOf(order, kind);
  let number = list.length + 1;
  while (list.includes(`${kind}-${number}`)) number += 1;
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
    order: { ...order, [kind]: putBeside(rowsOf(order, kind), id, besideId, stepsAfter) },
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
  const list = rowsOf(order, kind);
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
  const list = rowsOf(useTracks.getState().order, kind);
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
  const music = given === null ? MUSIC_ROWS_OF_A_FILM_WITHOUT_TRACKS : given[FORMER_MUSIC_KEY];
  const sound = isStringList(music) && music.length > 0 ? soundRowsOfOlderFilm(pick('audio'), music) : { rows: pick('audio'), former: [] };
  const kept = Object.entries(given ?? {}).filter(
    (entry): entry is [string, readonly string[]] => entry[0] !== FORMER_MUSIC_KEY && isStringList(entry[1]) && entry[1].length > 0,
  );
  return {
    order: { ...Object.fromEntries(kept), ...Object.fromEntries(trackKinds().map((kind) => [kind, pick(kind)])), audio: sound.rows },
    former: sound.former,
  };
}

function restoredRows(value: unknown): readonly string[] | null {
  if (!isStringList(value) || value.length === 0) return null;
  return value.map((key) => (key === ROW_KEY_BEFORE_FIRST_TRACKS ? firstTrackId(ROW_KEY_BEFORE_FIRST_TRACKS) : key));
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
    const ids = rowsOf(state.order, kind);
    const placedIds = rows.filter((one) => ids.includes(one));
    return [...placedIds, ...ids.filter((one) => !placedIds.includes(one))];
  };
  const kinds = new Set([...Object.keys(state.order), ...trackKinds()]);
  const order: TrackOrder = Object.fromEntries([...kinds].map((kind) => [kind, inRows(kind)]));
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
