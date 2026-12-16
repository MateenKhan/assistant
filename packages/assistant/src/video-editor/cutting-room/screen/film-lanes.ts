import type { FilmstripSource, Lane, LanePiece, PieceSound } from '../lanes/window-math';
import { audioDurationMs, hasTake, clipDurationMs, cutTimesMs, type AudioClip, type Clip, type Edit } from '../model/timeline';
import { overlapsAny, placedEndMs } from '../model/placed-items';
import { MAIN_AUDIO_TRACK_ID, MAIN_VIDEO_TRACK_ID } from '../model/tracks';
import { isTrackOff, switchedOffOf } from '../model/track-switches';
import type { TextPiece } from '../model/text-piece';
import { keyframeLocalTimes } from '../model/piece-keyframes';
import { overlayName } from '../overlays/overlay-piece';

export type TakeNames = (takeId: string) => string;
export type TakePictures = (takeId: string) => string | undefined;
export type TakeSounds = (takeId: string) => boolean;
export type TakeVideos = (takeId: string) => string | undefined;

const NO_PICTURES: TakePictures = () => undefined;
const NO_SOUNDS: TakeSounds = () => false;
const NO_VIDEOS: TakeVideos = () => undefined;
const CAMERA_PIECE_NAME = 'Camera move';
const MUSIC_RATE = 1;

export type LaneIndex = { readonly lanes: readonly Lane[]; readonly pieceById: ReadonlyMap<string, { readonly laneId: string; readonly piece: LanePiece }> };

type Looks = { readonly nameOf: TakeNames; readonly pictureOf: TakePictures; readonly soundOf: TakeSounds; readonly videoOf: TakeVideos };

function clipName(clip: Clip, nameOf: TakeNames): string {
  if (clip.kind === 'title') return clip.text;
  return hasTake(clip) ? nameOf(clip.takeId) : CAMERA_PIECE_NAME;
}

function takeSound(clip: Clip, soundOf: TakeSounds): PieceSound | undefined {
  return clip.kind === 'take' && soundOf(clip.takeId) ? { source: { from: 'take', id: clip.takeId }, inMs: clip.inMs, rate: clip.speed } : undefined;
}

function takeFilmstrip(clip: Clip, videoOf: TakeVideos): FilmstripSource | undefined {
  const url = clip.kind === 'take' ? videoOf(clip.takeId) : undefined;
  return clip.kind === 'take' && url ? { mediaId: clip.takeId, url, inMs: clip.inMs, rate: clip.speed } : undefined;
}

function picturePiece(clip: Clip, startMs: number, lengthMs: number, looks: Looks): LanePiece {
  const pictureUrl = !hasTake(clip) ? undefined : looks.pictureOf(clip.takeId);
  const sound = takeSound(clip, looks.soundOf);
  const filmstrip = takeFilmstrip(clip, looks.videoOf);
  const piece = { id: clip.id, startMs, lengthMs, name: clipName(clip, looks.nameOf) };
  const beats = sound && clip.kind === 'take' && clip.beats?.on ? { beats: clip.beats } : {};
  const keyframesMs = keyframeLocalTimes(clip, lengthMs);
  return { ...piece, ...(pictureUrl ? { pictureUrl } : {}), ...(sound ? { sound } : {}), ...(filmstrip ? { filmstrip } : {}), ...beats, ...(keyframesMs.length > 0 ? { keyframesMs } : {}) };
}

function soundPiece(clip: AudioClip): LanePiece {
  if (clip.beatmaker) return { id: clip.id, startMs: clip.startMs, lengthMs: audioDurationMs(clip), name: clip.name, pattern: { beats: clip.beatmaker, inMs: clip.inMs } };
  const sound: PieceSound = { source: { from: 'file', id: clip.fileId }, inMs: clip.inMs, rate: MUSIC_RATE };
  return { id: clip.id, startMs: clip.startMs, lengthMs: audioDurationMs(clip), name: clip.name, sound, ...(clip.beats?.on ? { beats: clip.beats } : {}) };
}

function textLanePiece(piece: TextPiece): LanePiece {
  return { id: piece.id, startMs: piece.startMs, lengthMs: piece.lengthMs, name: overlayName(piece) ?? piece.content.words };
}

export function lanesOf(edit: Edit, nameOf: TakeNames, pictureOf: TakePictures = NO_PICTURES, soundOf: TakeSounds = NO_SOUNDS, videoOf: TakeVideos = NO_VIDEOS): Lane[] {
  const cuts = cutTimesMs(edit.clips);
  const looks: Looks = { nameOf, pictureOf, soundOf, videoOf };
  const lanes: Lane[] = [
    { id: MAIN_VIDEO_TRACK_ID, kind: 'video', pieces: edit.clips.map((clip, index) => picturePiece(clip, cuts[index], clipDurationMs(clip), looks)) },
  ];
  for (const track of edit.videoLayers) {
    lanes.push({ id: track.id, kind: 'video', pieces: track.items.map((item) => picturePiece(item, item.startMs, placedEndMs(item) - item.startMs, looks)) });
  }
  lanes.push({ id: MAIN_AUDIO_TRACK_ID, kind: 'audio', pieces: edit.audio.map(soundPiece) });
  for (const track of edit.audioLayers) lanes.push({ id: track.id, kind: 'audio', pieces: track.items.map(soundPiece) });
  for (const track of edit.textTracks) lanes.push({ id: track.id, kind: 'text', pieces: track.items.map(textLanePiece) });
  return switchedOffOf(edit).length === 0 ? lanes : lanes.map((lane) => (isTrackOff(edit, lane.id) ? { ...lane, off: true } : lane));
}

const isVideoLayerLane = (lane: Lane): boolean => lane.kind === 'video' && lane.id !== MAIN_VIDEO_TRACK_ID;

export function onScreenOrder(lanes: readonly Lane[]): Lane[] {
  return [...lanes.filter((lane) => !isVideoLayerLane(lane)).reverse(), ...lanes.filter(isVideoLayerLane)];
}

export function indexLanes(lanes: readonly Lane[]): LaneIndex {
  const pieceById = new Map<string, { laneId: string; piece: LanePiece }>();
  for (const lane of lanes) for (const piece of lane.pieces) pieceById.set(piece.id, { laneId: lane.id, piece });
  return { lanes, pieceById };
}

export function overlapsOnLane(index: LaneIndex, pieceId: string, laneId: string, startMs: number, lengthMs: number): boolean {
  if (laneId === MAIN_VIDEO_TRACK_ID) return false;
  const lane = index.lanes.find((each) => each.id === laneId);
  if (!lane) return true;
  const others = lane.pieces.filter((piece) => piece.id !== pieceId).map((piece) => ({ id: piece.id, startMs: piece.startMs, endMs: piece.startMs + piece.lengthMs }));
  return overlapsAny(others, { id: pieceId, startMs, endMs: startMs + lengthMs });
}

export function trimDeltaMs(index: LaneIndex, pieceId: string, edge: 'start' | 'end', timeMs: number): number {
  const found = index.pieceById.get(pieceId);
  if (!found) return 0;
  const { startMs, lengthMs } = found.piece;
  return edge === 'start' ? timeMs - startMs : timeMs - (startMs + lengthMs);
}

const END_FRAME_MS = 1;

export function filmIsEmpty(lanes: readonly Lane[]): boolean {
  return lanes.every((lane) => lane.pieces.length === 0);
}

export function trimmedEdgeMs(piece: LanePiece, edge: 'start' | 'end'): number {
  return edge === 'start' ? piece.startMs : piece.startMs + piece.lengthMs - END_FRAME_MS;
}
