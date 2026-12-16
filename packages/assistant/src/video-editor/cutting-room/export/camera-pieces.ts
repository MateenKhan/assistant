import type { ShotTake } from '../host/contract';
import { FULL_VOLUME, type CameraClip, type Clip, type Edit, type TakeClip } from '../model/timeline';
import { videoFacts } from '../storage/probe-take';
import { newTakeId, type Take } from '../storage/takes';

export type CameraFilmer = (signal: AbortSignal) => Promise<ShotTake>;

export type FilmedCamera = { readonly edit: Edit; readonly takeById: Map<string, Take> };

function takeOfCamera(clip: CameraClip, takeId: string, sourceMs: number): TakeClip {
  const { kind: _kind, moveMs, inMs, shownMs, ...dressing } = clip;
  const scale = moveMs > 0 ? sourceMs / moveMs : 1;
  const from = Math.min(inMs * scale, sourceMs);
  const to = Math.min((inMs + shownMs) * scale, sourceMs);
  return { ...dressing, kind: 'take', takeId, sourceMs, inMs: from, outMs: Math.max(to, from), speed: 1, volume: FULL_VOLUME };
}

export function withCameraTake(edit: Edit, takeId: string, sourceMs: number): Edit {
  const clips: Clip[] = edit.clips.map((clip) => (clip.kind === 'camera' ? takeOfCamera(clip, takeId, sourceMs) : clip));
  return { ...edit, clips };
}

export function cameraPiecesIn(edit: Edit): boolean {
  return edit.clips.some((clip) => clip.kind === 'camera');
}

export async function filmCameraPieces(edit: Edit, takeById: Map<string, Take>, film: CameraFilmer, signal: AbortSignal): Promise<FilmedCamera> {
  if (!cameraPiecesIn(edit)) return { edit, takeById };
  const shot = await film(signal);
  const bytes = await shot.blob.arrayBuffer();
  const blob = new Blob([bytes], { type: shot.blob.type });
  const facts = await videoFacts(bytes, blob, undefined);
  const take: Take = { id: newTakeId(), name: shot.name, kind: 'video', at: Date.now(), blob, ...facts, thumbUrl: null };
  const withTake = new Map(takeById);
  withTake.set(take.id, take);
  return { edit: withCameraTake(edit, take.id, take.durationMs), takeById: withTake };
}

const NO_CAMERA = 'The camera move cannot be filmed here: open the film editor from the camera in the design app.';

export function filmCameraNow(edit: Edit, takeById: Map<string, Take>, camera: { readonly film: CameraFilmer } | null, signal: AbortSignal): Promise<FilmedCamera> {
  if (!cameraPiecesIn(edit)) return Promise.resolve({ edit, takeById });
  if (!camera) return Promise.reject(new Error(NO_CAMERA));
  return filmCameraPieces(edit, takeById, camera.film, signal);
}
