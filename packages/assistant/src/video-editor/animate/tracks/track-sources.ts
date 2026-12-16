import { audioDurationMs } from '../../cutting-room/model/timeline';
import { importMedia, mediaKindOf } from '../../cutting-room/storage/import-media';
import { movePiecesOffRow, useComposer } from '../../packages/composer';
import { addTextAt, useAnimateText } from '../../packages/text';
import { playSeconds } from '../animate-store';
import { addMediaBlob } from '../media/add-media';
import { placeSound, useAnimateAudio } from '../rows/audio-store';
import { useVideoClips } from '../video-clips';
import type { EditorTrackKind } from '../../cutting-room/host/contract';
import { hostTrackRow } from './host-tracks';
import { composedRowOf } from './sound-rows';
import { isOverlayPiece } from './text-pieces';
import { requestTool } from './tool-request';
import { addTrackBelow, assignClip, removeTrack, type TrackKind, trackIdsOf } from './track-store';

const MS_PER_SECOND = 1000;
const PICTURE_ACCEPT = 'video/*,image/*';
const SOUND_ACCEPT = 'audio/*';
const HOST_ADD_LABEL = 'Add to';

export type FileFamily = 'picture' | 'sound';

type OwnAction = { readonly label: string; readonly run: (atS: number, trackId: string) => void };

type TrackSource = {
  readonly label: string;
  readonly accept: string | null;
  readonly family: FileFamily | null;
  readonly clipIds: () => readonly string[];
  readonly own: OwnAction | null;
  readonly rowFor?: (clipId: string, trackId: string) => string;
  readonly rowRemoved?: (trackId: string, heirId: string) => void;
};

function videoIds(): readonly string[] {
  return useVideoClips.getState().clips.map((clip) => clip.id);
}

function textIds(overlay: boolean): readonly string[] {
  return useAnimateText
    .getState()
    .textTracks.flatMap((track) => track.items)
    .filter((piece) => isOverlayPiece(piece) === overlay)
    .map((piece) => piece.id);
}

function soundIds(): readonly string[] {
  return useAnimateAudio.getState().clips.map((clip) => clip.id);
}

function overlapsComposedPiece(clipId: string, trackId: string, rows: readonly string[]): boolean {
  const clip = useAnimateAudio.getState().clips.find((one) => one.id === clipId);
  if (!clip) return false;
  const startMs = clip.startMs;
  const endMs = startMs + audioDurationMs(clip);
  return useComposer
    .getState()
    .tracks.some(
      (piece) => composedRowOf(rows, piece.rowId) === trackId && piece.startMs < endMs && startMs < piece.startMs + piece.lengthMs,
    );
}

function soundRowFor(clipId: string, trackId: string): string {
  const rows = trackIdsOf('audio');
  if (!overlapsComposedPiece(clipId, trackId, rows)) return trackId;
  return rows[rows.indexOf(trackId) + 1] ?? addTrackBelow('audio', trackId);
}

export const TRACK_SOURCES: Readonly<Record<TrackKind, TrackSource>> = {
  video: {
    label: 'Video',
    accept: PICTURE_ACCEPT,
    family: 'picture',
    clipIds: videoIds,
    own: null,
  },
  text: {
    label: 'Text',
    accept: null,
    family: null,
    clipIds: () => textIds(false),
    own: { label: 'Add text', run: (atS) => void addTextAt(atS) },
  },
  overlay: {
    label: 'Overlay',
    accept: null,
    family: null,
    clipIds: () => textIds(true),
    own: { label: 'Add overlay', run: () => requestTool('overlays') },
  },
  audio: {
    label: 'Sound',
    accept: SOUND_ACCEPT,
    family: 'sound',
    clipIds: soundIds,
    own: { label: 'Record music', run: () => requestTool('composer') },
    rowFor: soundRowFor,
    rowRemoved: movePiecesOffRow,
  },
};

const NO_SOURCE: TrackSource = { label: '', accept: null, family: null, clipIds: () => [], own: null };

function hostSource(row: EditorTrackKind): TrackSource {
  return {
    label: row.label,
    accept: null,
    family: null,
    clipIds: row.clipIds,
    own: { label: `${HOST_ADD_LABEL} ${row.label}`, run: () => row.addRow() },
  };
}

export function trackSource(kind: TrackKind): TrackSource {
  const row = TRACK_SOURCES[kind] ? undefined : hostTrackRow(kind);
  return TRACK_SOURCES[kind] ?? (row ? hostSource(row) : NO_SOURCE);
}

export function removeTrackRow(kind: TrackKind, trackId: string): void {
  const heirId = removeTrack(kind, trackId);
  if (heirId !== null) trackSource(kind).rowRemoved?.(trackId, heirId);
}

export const FAMILY_TRACKS: Readonly<Record<FileFamily, readonly TrackKind[]>> = {
  picture: ['video'],
  sound: ['audio'],
};

export function familyOf(type: string, name: string): FileFamily | null {
  const kind = mediaKindOf(type, name);
  if (kind === 'video' || kind === 'photo') return 'picture';
  if (kind === 'audio') return 'sound';
  return null;
}

export async function placeInto(kind: TrackKind, trackId: string, run: () => unknown): Promise<void> {
  const { clipIds, rowFor } = trackSource(kind);
  const before = new Set(clipIds());
  await run();
  for (const id of clipIds()) if (!before.has(id)) assignClip(id, rowFor ? rowFor(id, trackId) : trackId);
}

async function placeFiles(family: FileFamily, files: readonly File[], atS: number): Promise<void> {
  if (family === 'picture') {
    let at = atS;
    for (const file of files) {
      const before = new Set(videoIds());
      await addMediaBlob(file, file.name, at);
      const added = useVideoClips.getState().clips.find((clip) => !before.has(clip.id));
      if (added) at = added.startS + added.seconds;
    }
    return;
  }
  let atMs = atS * MS_PER_SECOND;
  for (const sound of await importMedia(files)) atMs += placeSound(sound, atMs).outMs;
}

export function dropFiles(kind: TrackKind, trackId: string, files: readonly File[], atS: number): Promise<void> {
  const family = trackSource(kind).family;
  if (family === null) return Promise.resolve();
  const fitting = files.filter((file) => familyOf(file.type, file.name) === family);
  if (fitting.length === 0) return Promise.resolve();
  return placeInto(kind, trackId, () => placeFiles(family, fitting, atS));
}

export function runOwnAction(kind: TrackKind, trackId: string): void {
  const own = trackSource(kind).own;
  if (own) void placeInto(kind, trackId, () => own.run(playSeconds(), trackId));
}
