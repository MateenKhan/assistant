import { kindOf, type VideoClip } from '../video-clips';
import { sourceSecondsAt } from './clip-piece';
import { type ClipMask, clampMaskBox, maskBoxAt, type MaskBox, type MaskKeyframe } from './mask-model';

const ANALYSIS_WIDTH = 240;
const STEP_S = 0.12;
const SEARCH_RADIUS_PX = 26;
const SAMPLE_SIDE = 12;
const SEEK_TIMEOUT_MS = 1500;

function sampleLuma(data: Uint8ClampedArray, width: number, height: number, box: MaskBox): Float32Array {
  const out = new Float32Array(SAMPLE_SIDE * SAMPLE_SIDE);
  let sum = 0;
  for (let sy = 0; sy < SAMPLE_SIDE; sy += 1) {
    const py = Math.min(height - 1, Math.max(0, Math.round((box.y + ((sy + 0.5) / SAMPLE_SIDE) * box.height) * height)));
    for (let sx = 0; sx < SAMPLE_SIDE; sx += 1) {
      const px = Math.min(width - 1, Math.max(0, Math.round((box.x + ((sx + 0.5) / SAMPLE_SIDE) * box.width) * width)));
      const i = (py * width + px) * 4;
      const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      out[sy * SAMPLE_SIDE + sx] = luma;
      sum += luma;
    }
  }
  const mean = sum / out.length;
  for (let i = 0; i < out.length; i += 1) out[i] -= mean;
  return out;
}

function sadAt(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  box: MaskBox,
  dxPx: number,
  dyPx: number,
  template: Float32Array,
): number {
  const shifted: MaskBox = {
    ...box,
    x: box.x + dxPx / width,
    y: box.y + dyPx / height,
  };
  if (shifted.x < 0 || shifted.y < 0 || shifted.x + shifted.width > 1 || shifted.y + shifted.height > 1) {
    return Number.POSITIVE_INFINITY;
  }
  const candidate = sampleLuma(data, width, height, shifted);
  let sad = 0;
  for (let i = 0; i < template.length; i += 1) sad += Math.abs(candidate[i] - template[i]);
  return sad;
}

function findBestShift(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  box: MaskBox,
  template: Float32Array,
): { readonly dx: number; readonly dy: number } {
  let bestDx = 0;
  let bestDy = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let dy = -SEARCH_RADIUS_PX; dy <= SEARCH_RADIUS_PX; dy += 2) {
    for (let dx = -SEARCH_RADIUS_PX; dx <= SEARCH_RADIUS_PX; dx += 2) {
      const score = sadAt(data, width, height, box, dx, dy, template);
      if (score < bestScore) {
        bestScore = score;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }
  for (let dy = bestDy - 1; dy <= bestDy + 1; dy += 1) {
    for (let dx = bestDx - 1; dx <= bestDx + 1; dx += 1) {
      const score = sadAt(data, width, height, box, dx, dy, template);
      if (score < bestScore) {
        bestScore = score;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }
  return { dx: bestDx, dy: bestDy };
}

function seekVideo(video: HTMLVideoElement, targetS: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - targetS) < 0.01) {
      resolve();
      return;
    }
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', finish);
      clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, SEEK_TIMEOUT_MS);
    video.addEventListener('seeked', finish, { once: true });
    video.currentTime = targetS;
  });
}

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';
    const onReady = (): void => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onErr);
      resolve(video);
    };
    const onErr = (): void => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onErr);
      reject(new Error('Could not open video for mask tracking.'));
    };
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('error', onErr);
    video.src = url;
  });
}

export async function trackMaskForward(
  clip: VideoClip,
  mask: ClipMask,
  startLocalS: number,
  signal: AbortSignal,
  onKeyframe: (keyframe: MaskKeyframe, progress: number) => void,
): Promise<readonly MaskKeyframe[]> {
  const clampedStart = Math.max(0, Math.min(clip.seconds, startLocalS));
  let currentBox = clampMaskBox(maskBoxAt(mask, clampedStart));
  const firstKey: MaskKeyframe = { atS: Number(clampedStart.toFixed(3)), ...currentBox };
  const keys: MaskKeyframe[] = [firstKey];
  onKeyframe(firstKey, 0);

  if (kindOf(clip) === 'photo' || clip.seconds - clampedStart < STEP_S) {
    return keys;
  }

  const video = await loadVideo(clip.url);
  try {
    const ratio = video.videoHeight > 0 && video.videoWidth > 0 ? video.videoHeight / video.videoWidth : 9 / 16;
    const width = ANALYSIS_WIDTH;
    const height = Math.max(60, Math.round(ANALYSIS_WIDTH * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return keys;

    await seekVideo(video, sourceSecondsAt(clip, clampedStart));
    if (signal.aborted) return keys;
    ctx.drawImage(video, 0, 0, width, height);
    let template = sampleLuma(ctx.getImageData(0, 0, width, height).data, width, height, currentBox);

    const span = Math.max(STEP_S, clip.seconds - clampedStart);
    for (let t = clampedStart + STEP_S; t <= clip.seconds + 0.01; t += STEP_S) {
      if (signal.aborted) break;
      const atS = Math.min(clip.seconds, t);
      await seekVideo(video, sourceSecondsAt(clip, atS));
      if (signal.aborted) break;
      ctx.drawImage(video, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height).data;
      const { dx, dy } = findBestShift(data, width, height, currentBox, template);
      currentBox = clampMaskBox({
        ...currentBox,
        x: currentBox.x + dx / width,
        y: currentBox.y + dy / height,
      });
      template = sampleLuma(data, width, height, currentBox);
      const key: MaskKeyframe = { atS: Number(atS.toFixed(3)), ...currentBox };
      keys.push(key);
      onKeyframe(key, Math.min(1, (atS - clampedStart) / span));
    }
    return keys;
  } finally {
    video.src = '';
    video.load();
  }
}
