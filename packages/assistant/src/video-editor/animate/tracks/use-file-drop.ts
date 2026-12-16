import { type RefObject, useEffect } from 'react';
import { lastRowAbove, showDropTargets, type TrackRowHit, timelineSecondsAt, trackRowAt } from '../../packages/timeline';
import { dropFiles, FAMILY_TRACKS, familyOf } from './track-sources';
import { addTrackBelow, TRACK_KINDS, type TrackKind } from './track-store';

function draggedKinds(transfer: DataTransfer | null): readonly TrackKind[] {
  if (!transfer?.types.includes('Files')) return [];
  const kinds = new Set<TrackKind>();
  for (const item of transfer.items) {
    if (item.kind !== 'file') continue;
    const family = familyOf(item.type, item.getAsFile()?.name ?? '');
    if (family) for (const kind of FAMILY_TRACKS[family]) kinds.add(kind);
  }
  return TRACK_KINDS.filter((kind) => kinds.has(kind));
}

function isTrackKind(kind: string): kind is TrackKind {
  return (TRACK_KINDS as readonly string[]).includes(kind);
}

type DropPlace = { readonly hit: TrackRowHit; readonly fresh: boolean };

function placeFor(root: HTMLElement, event: DragEvent, kinds: readonly TrackKind[]): DropPlace | null {
  const hit = trackRowAt(event.clientX, event.clientY);
  if (hit) return kinds.some((kind) => kind === hit.kind) ? { hit, fresh: false } : null;
  const below = lastRowAbove(root, event.clientY, kinds);
  return below ? { hit: below, fresh: true } : null;
}

export function useFileDrop(ref: RefObject<HTMLElement>, enabled: boolean): void {
  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return undefined;
    let shownRow: string | null = null;
    const reveal = (trackId: string | null): void => {
      if (trackId === shownRow) return;
      shownRow = trackId;
      if (trackId) root.querySelector<HTMLElement>(`[data-track-id="${trackId}"]`)?.scrollIntoView({ block: 'nearest' });
    };
    const over = (event: DragEvent): void => {
      const kinds = draggedKinds(event.dataTransfer);
      if (!event.dataTransfer?.types.includes('Files')) return;
      showDropTargets(kinds);
      event.preventDefault();
      const place = placeFor(root, event, kinds);
      event.dataTransfer.dropEffect = place ? 'copy' : 'none';
      reveal(place && !place.fresh ? place.hit.trackId : null);
    };
    const leave = (event: DragEvent): void => {
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) return;
      showDropTargets(null);
    };
    const drop = (event: DragEvent): void => {
      const kinds = draggedKinds(event.dataTransfer);
      showDropTargets(null);
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length === 0) return;
      event.preventDefault();
      const place = placeFor(root, event, kinds);
      if (!place || !isTrackKind(place.hit.kind)) return;
      const kind = place.hit.kind;
      const trackId = place.fresh ? addTrackBelow(kind, place.hit.trackId) : place.hit.trackId;
      const atS = Math.max(0, timelineSecondsAt(event.clientX) ?? 0);
      void dropFiles(kind, trackId, files, atS);
    };
    const clear = (): void => {
      shownRow = null;
      showDropTargets(null);
    };
    root.addEventListener('dragenter', over);
    root.addEventListener('dragover', over);
    root.addEventListener('dragleave', leave);
    root.addEventListener('drop', drop);
    window.addEventListener('dragend', clear);
    return () => {
      root.removeEventListener('dragenter', over);
      root.removeEventListener('dragover', over);
      root.removeEventListener('dragleave', leave);
      root.removeEventListener('drop', drop);
      window.removeEventListener('dragend', clear);
    };
  }, [ref, enabled]);
}
