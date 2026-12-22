export type PictureSize = { readonly width: number; readonly height: number };

const SHRINKABLE = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function fitInside(size: PictureSize, longestPx: number): PictureSize {
  const longest = Math.max(size.width, size.height);
  if (longestPx <= 0 || longest <= longestPx) return size;
  const scale = longestPx / longest;
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

export function shrunkType(type: string): string {
  return type === 'image/png' ? 'image/png' : 'image/jpeg';
}

function shrunkName(name: string, type: string): string {
  if (type !== 'image/jpeg' || /\.jpe?g$/i.test(name)) return name;
  return `${name.replace(/\.[^.]+$/, '')}.jpg`;
}

export async function shrinkPicture(file: File, longestPx: number, quality: number): Promise<File> {
  if (longestPx <= 0 || !SHRINKABLE.has(file.type) || typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const target = fitInside(bitmap, longestPx);
    if (target.width === bitmap.width) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, target.width, target.height);
    bitmap.close();
    const type = shrunkType(file.type);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    return blob && blob.size < file.size ? new File([blob], shrunkName(file.name, type), { type }) : file;
  } catch {
    return file;
  }
}
