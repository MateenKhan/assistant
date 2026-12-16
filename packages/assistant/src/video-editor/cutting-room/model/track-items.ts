import {
  audioSpan,
  insertedByStart,
  overlapsAny,
  placed,
  placedSpan,
  splitAudioItem,
  splitPlaced,
  trimPlacedBy,
  unplaced,
} from './placed-items';
import { clipAt, cutTimesMs, moveAudio, moveClip, replaceClip, splitClip, trimAudioBy, trimClipBy, type AudioClip, type Edge, type Edit, type PlacedClip } from './timeline';
import { deleteText, findText, moveText, moveTextToTrack, splitText, trimText } from './text-items';
import { findItem, MAIN_VIDEO_TRACK_ID, trackKind, withAudioTrack, withVideoLayer, type ItemPlace } from './tracks';

function audioItemsOf(edit: Edit, trackId: string): readonly AudioClip[] {
  if (trackKind(edit, trackId) !== 'audio') return [];
  return edit.audioLayers.find((track) => track.id === trackId)?.items ?? edit.audio;
}

function layerItemsOf(edit: Edit, trackId: string): readonly PlacedClip[] {
  return edit.videoLayers.find((track) => track.id === trackId)?.items ?? [];
}

function insertIndexAt(edit: Edit, startMs: number): number {
  const at = cutTimesMs(edit.clips).findIndex((cut) => cut >= startMs);
  return at < 0 ? edit.clips.length : at;
}

export function placeVideo(edit: Edit, trackId: string, item: PlacedClip): Edit {
  if (findItem(edit, item.id) || findText(edit, item.id) || trackKind(edit, trackId) !== 'video') return edit;
  if (trackId === MAIN_VIDEO_TRACK_ID) {
    const clips = [...edit.clips];
    clips.splice(insertIndexAt(edit, item.startMs), 0, unplaced(item));
    return { ...edit, clips };
  }
  const items = layerItemsOf(edit, trackId);
  const next = placed(item, item.startMs);
  if (overlapsAny(items.map(placedSpan), placedSpan(next))) return edit;
  return withVideoLayer(edit, trackId, () => insertedByStart(items, next));
}

export function placeAudio(edit: Edit, trackId: string, clip: AudioClip): Edit {
  if (findItem(edit, clip.id) || findText(edit, clip.id) || trackKind(edit, trackId) !== 'audio') return edit;
  const items = audioItemsOf(edit, trackId);
  const next = moveAudio(clip, clip.startMs);
  if (overlapsAny(items.map(audioSpan), audioSpan(next))) return edit;
  return withAudioTrack(edit, trackId, () => [...items, next]);
}

function replacedLayerItem(edit: Edit, place: ItemPlace & { kind: 'video'; main: false }, next: PlacedClip): Edit {
  const others = layerItemsOf(edit, place.trackId).filter((item) => item.id !== next.id);
  if (overlapsAny(others.map(placedSpan), placedSpan(next))) return edit;
  return withVideoLayer(edit, place.trackId, () => insertedByStart(others, next));
}

function replacedAudioItem(edit: Edit, trackId: string, next: AudioClip): Edit {
  const items = audioItemsOf(edit, trackId);
  if (overlapsAny(items.map(audioSpan), audioSpan(next))) return edit;
  return withAudioTrack(edit, trackId, () => items.map((each) => (each.id === next.id ? next : each)));
}

export function moveItem(edit: Edit, itemId: string, startMs: number): Edit {
  const place = findItem(edit, itemId);
  if (!place) return moveText(edit, itemId, startMs);
  if (place.kind === 'audio') return replacedAudioItem(edit, place.trackId, moveAudio(place.item, startMs));
  if (!place.main) return replacedLayerItem(edit, place, placed(place.item, startMs));
  const target = clipAt(cutTimesMs(edit.clips), Math.max(0, startMs))?.index ?? edit.clips.length - 1;
  return { ...edit, clips: moveClip(edit.clips, place.index, target) };
}

export function trimItem(edit: Edit, itemId: string, edge: Edge, deltaMs: number): Edit {
  const place = findItem(edit, itemId);
  if (!place) return trimText(edit, itemId, edge, deltaMs);
  if (place.kind === 'audio') return replacedAudioItem(edit, place.trackId, trimAudioBy(place.item, edge, deltaMs));
  if (!place.main) return replacedLayerItem(edit, place, trimPlacedBy(place.item, edge, deltaMs));
  return replaceClip(edit, trimClipBy(place.item, edge, deltaMs));
}

export function splitItem(edit: Edit, itemId: string, filmMs: number, newId: string): Edit {
  const place = findItem(edit, itemId);
  if (!place) return splitText(edit, itemId, filmMs, newId);
  if (findItem(edit, newId) || findText(edit, newId)) return edit;
  if (place.main && place.kind === 'video') return splitClip(edit, itemId, filmMs - cutTimesMs(edit.clips)[place.index], newId);
  if (place.kind === 'audio') {
    const sounds = splitAudioItem(place.item, filmMs - place.item.startMs, newId);
    return sounds ? withAudioTrack(edit, place.trackId, (items) => items.flatMap((each) => (each.id === itemId ? sounds : [each]))) : edit;
  }
  const pictures = splitPlaced(place.item, filmMs - place.item.startMs, newId);
  return pictures ? withVideoLayer(edit, place.trackId, (items) => items.flatMap((each) => (each.id === itemId ? pictures : [each]))) : edit;
}

export function deleteItem(edit: Edit, itemId: string): Edit {
  const place = findItem(edit, itemId);
  if (!place) return deleteText(edit, itemId);
  if (place.kind === 'audio') return withAudioTrack(edit, place.trackId, (items) => items.filter((each) => each.id !== itemId));
  if (!place.main) return withVideoLayer(edit, place.trackId, (items) => items.filter((each) => each.id !== itemId));
  return { ...edit, clips: edit.clips.filter((clip) => clip.id !== itemId) };
}

function filmStartOf(edit: Edit, place: ItemPlace): number {
  if (place.kind === 'audio' || !place.main) return place.item.startMs;
  return cutTimesMs(edit.clips)[place.index];
}

export function moveItemToTrack(edit: Edit, itemId: string, trackId: string, startMs?: number): Edit {
  const place = findItem(edit, itemId);
  if (!place) return moveTextToTrack(edit, itemId, trackId, startMs);
  if (trackKind(edit, trackId) !== place.kind) return edit;
  const at = startMs ?? filmStartOf(edit, place);
  if (place.trackId === trackId) return moveItem(edit, itemId, at);
  const lifted = deleteItem(edit, itemId);
  const landed = place.kind === 'audio' ? placeAudio(lifted, trackId, { ...place.item, startMs: at }) : placeVideo(lifted, trackId, placed(place.item, at));
  return landed === lifted ? edit : landed;
}

export { filmLengthMs } from './film-length';
