export const TAKE_THUMB_WIDTH_PX = 160;
export const TAKE_THUMB_TYPE = 'image/jpeg';
export const TAKE_THUMB_QUALITY = 0.8;

export function lastFrameThumb(canvas: HTMLCanvasElement, drawNow: (() => void) | undefined): Promise<Blob | null> {
  if (canvas.width === 0 || canvas.height === 0) return Promise.resolve(null);
  const thumb = document.createElement('canvas');
  thumb.width = TAKE_THUMB_WIDTH_PX;
  thumb.height = Math.max(1, Math.round((TAKE_THUMB_WIDTH_PX * canvas.height) / canvas.width));
  const context = thumb.getContext('2d');
  if (!context) return Promise.resolve(null);
  try {
    drawNow?.();
    context.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  } catch {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => thumb.toBlob(resolve, TAKE_THUMB_TYPE, TAKE_THUMB_QUALITY));
}
