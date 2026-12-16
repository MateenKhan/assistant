import { TAKE_THUMB_QUALITY, TAKE_THUMB_TYPE, TAKE_THUMB_WIDTH_PX, type MeasuredTake } from '../host/takes';
import { loadMediaKit, MediaKitMissing } from '../export/load-media-kit';
import { MS_PER_SECOND } from '../model/frames';

export const FALLBACK_FPS = 30;
const PACKETS_SAMPLED = 120;

export type TakeFacts = { durationMs: number; startMs: number; width: number; height: number; fps: number; thumb: Blob | null; hasAudio: boolean };

async function canvasBlob(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: TAKE_THUMB_TYPE, quality: TAKE_THUMB_QUALITY });
  return new Promise((resolve) => canvas.toBlob(resolve, TAKE_THUMB_TYPE, TAKE_THUMB_QUALITY));
}

export async function probeVideo(bytes: ArrayBuffer): Promise<TakeFacts> {
  const { Input, BufferSource, TAKE_FORMATS, CanvasSink } = await loadMediaKit();
  const input = new Input({ source: new BufferSource(bytes), formats: TAKE_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('The take holds no video.');
    const start = await track.getFirstTimestamp();
    const end = await track.computeDuration();
    const stats = await track.computePacketStats(PACKETS_SAMPLED);
    const width = await track.getDisplayWidth();
    const height = await track.getDisplayHeight();
    const fps = stats.averagePacketRate > 0 ? Math.round(stats.averagePacketRate) : FALLBACK_FPS;
    const hasAudio = (await input.getPrimaryAudioTrack().catch(() => null)) !== null;
    const thumb = await (async () => {
      const sink = new CanvasSink(track, { width: TAKE_THUMB_WIDTH_PX, height: Math.round((TAKE_THUMB_WIDTH_PX * height) / width), fit: 'fill' });
      const first = await sink.getCanvas(start);
      return first ? canvasBlob(first.canvas) : null;
    })().catch(() => null);
    return { durationMs: Math.max(0, (end - start) * MS_PER_SECOND), startMs: start * MS_PER_SECOND, width, height, fps, thumb, hasAudio };
  } finally {
    input.dispose();
  }
}

export function measuredFacts(measured: MeasuredTake): TakeFacts {
  return { durationMs: measured.durationMs, startMs: 0, width: measured.width, height: measured.height, fps: measured.fps, thumb: measured.thumb, hasAudio: false };
}

export function elementFacts(blob: Blob): Promise<TakeFacts> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'metadata';
  return new Promise<TakeFacts>((resolve, reject) => {
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.videoWidth === 0) reject(new Error('The video gave no length or size.'));
      else resolve({ durationMs: video.duration * MS_PER_SECOND, startMs: 0, width: video.videoWidth, height: video.videoHeight, fps: FALLBACK_FPS, thumb: null, hasAudio: true });
    };
    video.onerror = () => reject(new Error('The video would not open.'));
    video.src = url;
  }).finally(() => {
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
  });
}

export async function videoFacts(bytes: ArrayBuffer, blob: Blob, measured: MeasuredTake | undefined): Promise<TakeFacts> {
  try {
    const probed = await probeVideo(bytes);
    return { ...probed, thumb: probed.thumb ?? measured?.thumb ?? null };
  } catch (error) {
    if (error instanceof MediaKitMissing) throw error;
    if (measured) return measuredFacts(measured);
    return elementFacts(blob).catch(() => {
      throw error;
    });
  }
}

export async function probePhoto(blob: Blob): Promise<TakeFacts> {
  const bitmap = await createImageBitmap(blob);
  const height = Math.round((TAKE_THUMB_WIDTH_PX * bitmap.height) / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = TAKE_THUMB_WIDTH_PX;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, TAKE_THUMB_WIDTH_PX, height);
  const facts = { durationMs: 0, startMs: 0, width: bitmap.width, height: bitmap.height, fps: FALLBACK_FPS, thumb: await canvasBlob(canvas), hasAudio: false };
  bitmap.close();
  return facts;
}
