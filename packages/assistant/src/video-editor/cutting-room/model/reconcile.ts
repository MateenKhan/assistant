import { hasTake, stillClip, takeClip, type Clip, type Edit, type VideoTrack } from './timeline';

export type TakeFact = { readonly id: string; readonly kind: 'video' | 'photo'; readonly durationMs: number };

function clipOf(take: TakeFact): Clip {
  return take.kind === 'video' ? takeClip(take.id, take.id, take.durationMs) : stillClip(take.id, take.id);
}

function keptLayers(layers: readonly VideoTrack[], known: ReadonlySet<string>): readonly VideoTrack[] {
  let changed = false;
  const kept = layers.map((track) => {
    const items = track.items.filter((item) => !hasTake(item) || known.has(item.takeId));
    if (items.length === track.items.length) return track;
    changed = true;
    return { ...track, items };
  });
  return changed ? kept : layers;
}

export function reconcile(edit: Edit, takes: readonly TakeFact[]): Edit {
  const known = new Set(takes.map((take) => take.id));
  const kept = edit.clips.filter((clip) => !hasTake(clip) || known.has(clip.takeId));
  const videoLayers = keptLayers(edit.videoLayers, known);
  const seen = new Set(edit.seen);
  for (const clip of kept) if (hasTake(clip)) seen.add(clip.takeId);
  for (const track of videoLayers) for (const item of track.items) if (hasTake(item)) seen.add(item.takeId);
  const fresh = takes.filter((take) => !seen.has(take.id));
  if (fresh.length === 0 && kept.length === edit.clips.length && videoLayers === edit.videoLayers) return edit;
  return { ...edit, clips: [...kept, ...fresh.map(clipOf)], seen: [...seen, ...fresh.map((take) => take.id)], videoLayers };
}
