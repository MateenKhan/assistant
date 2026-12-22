export const PREVIEW_PATTERN = '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$';

export const PREVIEW_MAX_CHARS = 100_000;

const PREVIEW = new RegExp(PREVIEW_PATTERN);

export function isPreview(value: unknown): value is string {
  return typeof value === 'string' && value.length <= PREVIEW_MAX_CHARS && PREVIEW.test(value);
}

export function previewBytes(preview: string): number {
  const data = preview.slice(preview.indexOf(',') + 1);
  return Math.floor((data.length * 3) / 4);
}
