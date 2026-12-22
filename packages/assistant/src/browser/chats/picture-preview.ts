import { isPreview, previewBytes } from './preview-rule';

export type PreviewLimits = { maxSide: number; maxBytes: number };

export type MakePreview = (file: Blob, limits: PreviewLimits) => Promise<string | null>;

const DRAWABLE = /^image\/(jpeg|png|webp|gif|avif|bmp)$/;
const QUALITIES = [0.7, 0.5, 0.35, 0.2];
const SHRINKS = [1, 0.7, 0.5];

function drawn(bitmap: ImageBitmap, side: number): HTMLCanvasElement | null {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const browserPreview: MakePreview = async (file, limits) => {
  if (!DRAWABLE.test(file.type) || typeof document === 'undefined' || typeof createImageBitmap !== 'function') return null;
  const bitmap = await createImageBitmap(file);
  try {
    for (const shrink of SHRINKS) {
      const canvas = drawn(bitmap, limits.maxSide * shrink);
      if (!canvas) return null;
      for (const quality of QUALITIES) {
        const preview = canvas.toDataURL('image/jpeg', quality);
        if (isPreview(preview) && previewBytes(preview) <= limits.maxBytes) return preview;
      }
    }
    return null;
  } finally {
    bitmap.close();
  }
};
