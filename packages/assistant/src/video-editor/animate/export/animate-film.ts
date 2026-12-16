import { drawnAnimateText } from '../../packages/text';
import { useAdjustments } from '../adjust/adjustment-store';
import { useAnimate } from '../animate-store';
import { animateSurface, ensureAccount, sceneInFilm } from '../animate-surface';
import { useCameraLink } from '../legacy/cutting-room/camera/camera-link';
import { isNeutralLook } from '../legacy/cutting-room/look/look';
import { type Clip, cameraClip, type Edit, EMPTY_EDIT } from '../legacy/cutting-room/model/timeline';
import { probePhoto, videoFacts } from '../legacy/cutting-room/storage/take-probe';
import type { Take } from '../legacy/cutting-room/storage/takes';
import { asStillClip, asTakeClip } from '../media/clip-piece';
import { cropMasks } from '../media/crop-masks';
import { useAnimateMedia } from '../media/media-store';
import { useAnimateAudio } from '../rows/audio-store';
import { useAnimateColour } from '../rows/colour-store';
import { ANIMATE_CAMERA_PIECE_ID, liveJoins, useAnimateTransitions } from '../rows/transitions-store';
import { heardClips, useSoundSettings } from '../sound/sound-settings';
import { withVideoLines, withVolumeLines } from '../sound/volume-bake';
import { flattenedVideoClips } from '../tracks/flatten-video';
import { emptySlots, isPlayable, kindOf, slotsEmptyMessage, useVideoClips, type VideoClip } from '../video-clips';

const MS_IN_SECOND = 1000;

export function ensureEditorHost(): void {
  ensureAccount();
}

export function linkCamera(): Promise<void> {
  return animateSurface().linkCamera();
}

async function takeOf(clip: VideoClip): Promise<Take> {
  const blob = await (await fetch(clip.url)).blob();
  const photo = kindOf(clip) === 'photo';
  const facts = photo ? await probePhoto(blob) : await videoFacts(await blob.arrayBuffer(), blob, undefined);
  return {
    id: `animate-take-${clip.id}`,
    name: clip.name,
    kind: photo ? 'photo' : 'video',
    at: Date.now(),
    blob,
    ...facts,
    thumbUrl: null,
  };
}

export type AnimateFilm = {
  readonly edit: Edit;
  readonly takeById: Map<string, Take>;
};

export function cameraMs(): number {
  const camera = useCameraLink.getState().camera;
  const moveMs = camera ? camera.lengthMs() : 0;
  return moveMs > 0 ? moveMs : useAnimate.getState().lengthMs;
}

export const CLIPS_NOT_READY = 'Some clips are not on this device yet. Wait for them to load, or add the same files, then make the video.';

export async function animateFilm(): Promise<AnimateFilm> {
  const placed = useVideoClips.getState().clips;
  const empty = emptySlots(placed);
  if (empty > 0) throw new Error(slotsEmptyMessage(empty));
  if (!placed.every(isPlayable)) throw new Error(CLIPS_NOT_READY);
  const videos = flattenedVideoClips(placed);
  const takes = await Promise.all(videos.map(takeOf));
  const takeById = new Map(takes.map((take) => [take.id, take]));
  const look = useAnimateColour.getState().look;
  const dress = (clip: Clip): Clip => (isNeutralLook(look) ? clip : { ...clip, look });
  const videoClips = videos.map(
    (clip, index): Clip =>
      kindOf(clip) === 'photo' ? asStillClip(clip, takes[index].id) : asTakeClip(clip, takes[index].id, takes[index].durationMs),
  );
  const lined = await withVideoLines(
    videos.map((clip) => clip.id),
    videoClips,
    takeById,
  );
  const masks = await cropMasks(videos, lined.clips, takes);
  for (const mask of masks.takes) takeById.set(mask.id, mask);
  const { shape, custom } = useAnimateMedia.getState();
  const clips = [...lined.clips, ...(sceneInFilm() ? [cameraClip(ANIMATE_CAMERA_PIECE_ID, cameraMs())] : [])].map(dress);
  const order = clips.map((clip) => clip.id);
  const composed = await (await import('../composer-export')).composerExportClips();
  const edit: Edit = {
    ...EMPTY_EDIT,
    clips,
    ...(masks.track ? { videoLayers: [masks.track] } : {}),
    audio: [...(await withVolumeLines(heardClips(useAnimateAudio.getState().clips))), ...composed, ...lined.audio],
    ...(useSoundSettings.getState().evenLoudness ? { evenLoudness: true } : {}),
    transitions: liveJoins(order, useAnimateTransitions.getState().joins),
    ...(shape ? { shape } : {}),
    ...(custom ? { frame: custom } : {}),
    adjustments: useAdjustments.getState().layers.map((layer) => ({
      startMs: layer.startS * MS_IN_SECOND,
      endMs: (layer.startS + layer.seconds) * MS_IN_SECOND,
      look: layer.look,
      effects: layer.effects,
    })),
    ...(drawnAnimateText() as Pick<Edit, 'textTracks' | 'eventList'>),
  };
  return { edit, takeById };
}
