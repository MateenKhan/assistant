import type { AudioClip, AudioTrack, Clip, Edit, PlacedClip, VideoTrack } from './timeline';

export const MAIN_VIDEO_TRACK_ID = 'video-main';
export const MAIN_AUDIO_TRACK_ID = 'audio-main';

export type TrackKind = 'video' | 'audio' | 'text';

export type ItemPlace =
  | { readonly kind: 'video'; readonly trackId: string; readonly main: true; readonly index: number; readonly item: Clip }
  | { readonly kind: 'video'; readonly trackId: string; readonly main: false; readonly index: number; readonly item: PlacedClip }
  | { readonly kind: 'audio'; readonly trackId: string; readonly main: boolean; readonly index: number; readonly item: AudioClip };

export function videoTrackIds(edit: Edit): string[] {
  return [MAIN_VIDEO_TRACK_ID, ...edit.videoLayers.map((track) => track.id)];
}

export function audioTrackIds(edit: Edit): string[] {
  return [MAIN_AUDIO_TRACK_ID, ...edit.audioLayers.map((track) => track.id)];
}

export function trackKind(edit: Edit, trackId: string): TrackKind | null {
  if (trackId === MAIN_VIDEO_TRACK_ID || edit.videoLayers.some((track) => track.id === trackId)) return 'video';
  if (trackId === MAIN_AUDIO_TRACK_ID || edit.audioLayers.some((track) => track.id === trackId)) return 'audio';
  if (edit.textTracks.some((track) => track.id === trackId)) return 'text';
  return null;
}

export function textTrackIds(edit: Edit): string[] {
  return edit.textTracks.map((track) => track.id);
}

export function addTextTrack(edit: Edit, trackId: string): Edit {
  if (trackKind(edit, trackId) !== null) return edit;
  return { ...edit, textTracks: [...edit.textTracks, { id: trackId, items: [] }] };
}

export function addVideoTrack(edit: Edit, trackId: string): Edit {
  if (trackKind(edit, trackId) !== null) return edit;
  return { ...edit, videoLayers: [...edit.videoLayers, { id: trackId, items: [] }] };
}

export function addAudioTrack(edit: Edit, trackId: string): Edit {
  if (trackKind(edit, trackId) !== null) return edit;
  return { ...edit, audioLayers: [...edit.audioLayers, { id: trackId, items: [] }] };
}

export function removeTrack(edit: Edit, trackId: string): Edit {
  const videoLayers = edit.videoLayers.filter((track) => track.id !== trackId);
  if (videoLayers.length !== edit.videoLayers.length) return { ...edit, videoLayers };
  const audioLayers = edit.audioLayers.filter((track) => track.id !== trackId);
  if (audioLayers.length !== edit.audioLayers.length) return { ...edit, audioLayers };
  const textTracks = edit.textTracks.filter((track) => track.id !== trackId);
  if (textTracks.length !== edit.textTracks.length) return { ...edit, textTracks };
  return edit;
}

function inLayers<T extends { readonly id: string }>(layers: readonly { readonly id: string; readonly items: readonly T[] }[], itemId: string): { trackId: string; index: number; item: T } | null {
  for (const track of layers) {
    const index = track.items.findIndex((item) => item.id === itemId);
    if (index >= 0) return { trackId: track.id, index, item: track.items[index] };
  }
  return null;
}

export function findItem(edit: Edit, itemId: string): ItemPlace | null {
  const clipIndex = edit.clips.findIndex((clip) => clip.id === itemId);
  if (clipIndex >= 0) return { kind: 'video', trackId: MAIN_VIDEO_TRACK_ID, main: true, index: clipIndex, item: edit.clips[clipIndex] };
  const layer = inLayers(edit.videoLayers, itemId);
  if (layer) return { kind: 'video', main: false, ...layer };
  const soundIndex = edit.audio.findIndex((clip) => clip.id === itemId);
  if (soundIndex >= 0) return { kind: 'audio', trackId: MAIN_AUDIO_TRACK_ID, main: true, index: soundIndex, item: edit.audio[soundIndex] };
  const sound = inLayers(edit.audioLayers, itemId);
  return sound ? { kind: 'audio', main: false, ...sound } : null;
}

export function withVideoLayer(edit: Edit, trackId: string, change: (items: readonly PlacedClip[]) => readonly PlacedClip[]): Edit {
  return { ...edit, videoLayers: edit.videoLayers.map((track): VideoTrack => (track.id === trackId ? { ...track, items: change(track.items) } : track)) };
}

export function withAudioTrack(edit: Edit, trackId: string, change: (items: readonly AudioClip[]) => readonly AudioClip[]): Edit {
  if (trackId === MAIN_AUDIO_TRACK_ID) return { ...edit, audio: change(edit.audio) };
  return { ...edit, audioLayers: edit.audioLayers.map((track): AudioTrack => (track.id === trackId ? { ...track, items: change(track.items) } : track)) };
}
