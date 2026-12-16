import type { Edit } from './timeline';
import { MAIN_AUDIO_TRACK_ID, MAIN_VIDEO_TRACK_ID, trackKind } from './tracks';

const NONE_OFF: readonly string[] = [];

export function switchedOffOf(edit: Edit): readonly string[] {
  return edit.switchedOff ?? NONE_OFF;
}

export function isTrackOff(edit: Edit, trackId: string): boolean {
  return switchedOffOf(edit).includes(trackId);
}

export function switchTrack(edit: Edit, trackId: string): Edit {
  if (trackKind(edit, trackId) === null) return edit;
  const off = switchedOffOf(edit);
  return { ...edit, switchedOff: off.includes(trackId) ? off.filter((id) => id !== trackId) : [...off, trackId] };
}

export function silencedItemIds(edit: Edit): ReadonlySet<string> {
  const silenced = new Set<string>();
  if (switchedOffOf(edit).length === 0) return silenced;
  if (isTrackOff(edit, MAIN_VIDEO_TRACK_ID)) for (const clip of edit.clips) silenced.add(clip.id);
  if (isTrackOff(edit, MAIN_AUDIO_TRACK_ID)) for (const clip of edit.audio) silenced.add(clip.id);
  for (const track of [...edit.videoLayers, ...edit.audioLayers]) if (isTrackOff(edit, track.id)) for (const item of track.items) silenced.add(item.id);
  return silenced;
}
