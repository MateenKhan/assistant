import type { PieceKeyframe } from '../legacy/cutting-room/model/piece-keyframes';
import { type Clip, cutTimesMs, type PlacedClip, stillClip, type VideoTrack } from '../legacy/cutting-room/model/timeline';
import type { Take } from '../legacy/cutting-room/storage/takes';
import { inMsOf, speedOf, type VideoClip } from '../video-clips';
import { maskBoxAt } from './mask-model';

export const CROP_MASK_TRACK_ID = 'animate-crop-masks';
const MASK_COLOUR = '#000';
const MASK_TYPE = 'image/png';

type Size = { readonly width: number; readonly height: number };

export type CropMasks = {
  readonly track: VideoTrack | null;
  readonly takes: readonly Take[];
};

async function maskBlob(clip: VideoClip, size: Size): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser gave no canvas to crop with.');
  context.fillStyle = MASK_COLOUR;
  if (clip.crop) {
    context.fillRect(0, 0, size.width, size.height);
    context.clearRect(
      clip.crop.left * size.width,
      clip.crop.top * size.height,
      size.width * (1 - clip.crop.left - clip.crop.right),
      size.height * (1 - clip.crop.top - clip.crop.bottom),
    );
  }
  if (clip.mask) {
    const box = maskBoxAt(clip.mask, 0);
    const x = box.x * size.width;
    const y = box.y * size.height;
    const w = box.width * size.width;
    const h = box.height * size.height;
    const shapeCanvas = document.createElement('canvas');
    shapeCanvas.width = size.width;
    shapeCanvas.height = size.height;
    const shapeCtx = shapeCanvas.getContext('2d');
    if (shapeCtx) {
      if (clip.mask.invert) {
        shapeCtx.fillStyle = 'transparent';
        shapeCtx.fillRect(0, 0, size.width, size.height);
        shapeCtx.fillStyle = MASK_COLOUR;
        if (clip.mask.feather > 0) shapeCtx.filter = `blur(${clip.mask.feather}px)`;
        shapeCtx.beginPath();
        if (clip.mask.shape === 'ellipse') shapeCtx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else shapeCtx.rect(x, y, w, h);
        shapeCtx.fill();
      } else {
        shapeCtx.fillStyle = MASK_COLOUR;
        shapeCtx.fillRect(0, 0, size.width, size.height);
        shapeCtx.globalCompositeOperation = 'destination-out';
        if (clip.mask.feather > 0) shapeCtx.filter = `blur(${clip.mask.feather}px)`;
        shapeCtx.beginPath();
        if (clip.mask.shape === 'ellipse') shapeCtx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else shapeCtx.rect(x, y, w, h);
        shapeCtx.fill();
      }
      context.drawImage(shapeCanvas, 0, 0);
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The crop could not be drawn.'))), MASK_TYPE),
  );
}

function stillKeys(clip: VideoClip, keys: readonly PieceKeyframe[] | undefined): readonly PieceKeyframe[] | undefined {
  if (!keys || keys.length === 0) return undefined;
  if (clip.kind === 'photo') return keys;
  return keys.map((key) => ({
    ...key,
    atMs: (key.atMs - inMsOf(clip)) / speedOf(clip),
  }));
}

async function maskFor(
  clip: VideoClip,
  piece: Clip,
  take: Take,
  startMs: number,
  shownMs: number,
): Promise<{ item: PlacedClip; take: Take } | null> {
  if ((!clip.crop && !clip.mask) || take.width <= 0 || take.height <= 0) return null;
  const blob = await maskBlob(clip, take);
  const maskTake: Take = {
    id: `animate-crop-mask-${clip.id}`,
    name: `${clip.name} crop`,
    kind: 'photo',
    at: Date.now(),
    blob,
    durationMs: 0,
    startMs: 0,
    width: take.width,
    height: take.height,
    fps: take.fps,
    thumb: null,
    thumbUrl: null,
  };
  const keyframes = stillKeys(clip, 'keyframes' in piece ? piece.keyframes : undefined);
  const item: PlacedClip = {
    ...stillClip(`animate-crop-mask-${clip.id}`, maskTake.id),
    shownMs,
    startMs,
    ...('placement' in piece && piece.placement ? { placement: piece.placement } : {}),
    ...(keyframes ? { keyframes } : {}),
    ...('fit' in piece && piece.fit === 'fill' ? { fit: 'fill' as const } : {}),
  };
  return { item, take: maskTake };
}

export async function cropMasks(videos: readonly VideoClip[], pieces: readonly Clip[], takes: readonly Take[]): Promise<CropMasks> {
  const cuts = cutTimesMs(pieces);
  const made = await Promise.all(
    videos.map((clip, index) => maskFor(clip, pieces[index], takes[index], cuts[index], cuts[index + 1] - cuts[index])),
  );
  const kept = made.flatMap((mask) => (mask ? [mask] : []));
  if (kept.length === 0) return { track: null, takes: [] };
  return {
    track: { id: CROP_MASK_TRACK_ID, items: kept.map((mask) => mask.item) },
    takes: kept.map((mask) => mask.take),
  };
}
