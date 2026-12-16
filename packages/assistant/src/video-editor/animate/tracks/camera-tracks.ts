import { provideShotTrackRank } from '../../camera-screen/library-shot';
import { useShotLibrary } from '../../camera-screen/shot-library-store';
import { patchAnimate, useAnimate } from '../animate-store';
import { playSequence } from '../legacy/watch/watch-replay';
import { openMediaApp } from '../media/media-view-request';
import { assignClip, trackOfClip, useTracks } from './track-store';

type Tracks = ReturnType<typeof useTracks.getState>;

const SHOT_CLIP_PREFIX = 'shot-';

let addingTo: string | null = null;

export function shotClipId(key: number): string {
  return `${SHOT_CLIP_PREFIX}${key}`;
}

export function shotKeyOf(clipId: string): number | null {
  const key = clipId.startsWith(SHOT_CLIP_PREFIX) ? Number(clipId.slice(SHOT_CLIP_PREFIX.length)) : Number.NaN;
  return Number.isInteger(key) ? key : null;
}

export function cameraTrackOf(key: number, state: Tracks = useTracks.getState()): string {
  return trackOfClip(state, 'camera', shotClipId(key));
}

export function shotClipIds(): readonly string[] {
  return useShotLibrary.getState().sequence.map((segment) => shotClipId(segment.key));
}

export function keepOnTrackOf(key: number, likeKey: number): void {
  const trackId = cameraTrackOf(likeKey);
  if (cameraTrackOf(key) !== trackId) assignClip(shotClipId(key), trackId);
}

export function cameraLayoutKey(state: Tracks): string {
  const placed = Object.entries(state.assigned)
    .filter(([clipId]) => clipId.startsWith(SHOT_CLIP_PREFIX))
    .map(([clipId, trackId]) => `${clipId}:${trackId}`);
  return `${state.order.camera.join(',')}|${placed.join(',')}`;
}

export function addShotsTo(trackId: string): void {
  addingTo = trackId;
  patchAnimate({ focus: 'camera' });
  openMediaApp();
}

provideShotTrackRank((key) => Math.max(0, useTracks.getState().order.camera.indexOf(cameraTrackOf(key))));

useTracks.subscribe((state, before) => {
  if (useAnimate.getState().open && cameraLayoutKey(state) !== cameraLayoutKey(before)) playSequence();
});

useAnimate.subscribe((state) => {
  if (state.focus !== 'camera') addingTo = null;
});

useShotLibrary.subscribe((state, before) => {
  if (addingTo === null || state.sequence === before.sequence) return;
  const known = new Set(before.sequence.map((segment) => segment.key));
  const fresh = known.size === 0 ? state.sequence.slice(-1) : state.sequence.filter((segment) => !known.has(segment.key));
  if (fresh.length !== 1) return;
  for (const segment of fresh) if (cameraTrackOf(segment.key) !== addingTo) assignClip(shotClipId(segment.key), addingTo);
});
