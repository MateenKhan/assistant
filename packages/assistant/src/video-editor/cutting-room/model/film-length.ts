import { audioItemEndMs, placedEndMs } from './placed-items';
import { textEndMs } from './text-piece';
import { totalDurationMs, type Edit } from './timeline';

export function filmLengthMs(edit: Edit): number {
  let end = totalDurationMs(edit.clips);
  for (const track of edit.videoLayers) for (const item of track.items) end = Math.max(end, placedEndMs(item));
  for (const clip of edit.audio) end = Math.max(end, audioItemEndMs(clip));
  for (const track of edit.audioLayers) for (const clip of track.items) end = Math.max(end, audioItemEndMs(clip));
  for (const track of edit.textTracks) for (const piece of track.items) end = Math.max(end, textEndMs(piece));
  return end;
}
