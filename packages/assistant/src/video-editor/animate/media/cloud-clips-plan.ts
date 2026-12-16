import type { SharedRef } from '../legacy/cutting-room/host/share-address';
import type { VideoClip } from '../video-clips';

export const READ_IDS_MOST = 100;
export const OWNER_READ_PATH = '/api/video/media/read';
export const SHARED_READ_PATH = '/api/video/shared/media/read';

export type CloudPlan = {
  readonly mediaIds: readonly string[];
  readonly absentClipIds: readonly string[];
};

export type ReadRoute = {
  readonly path: string;
  readonly fields: Readonly<Record<string, string>>;
};

export type ReadLink = {
  readonly id: string;
  readonly url: string;
  readonly expiresAtMs: number;
  readonly sizeBytes: number;
  readonly mime: string;
};

export function cloudPlan(clips: readonly VideoClip[]): CloudPlan {
  const mediaIds = new Set<string>();
  const absentClipIds: string[] = [];
  for (const clip of clips) {
    if (clip.missing !== 'loading') continue;
    if (clip.mediaId) mediaIds.add(clip.mediaId);
    else absentClipIds.push(clip.id);
  }
  return { mediaIds: [...mediaIds], absentClipIds };
}

export function batchesOf<T>(items: readonly T[], size: number): readonly (readonly T[])[] {
  const batches: T[][] = [];
  for (let start = 0; start < items.length; start += size) batches.push(items.slice(start, start + size));
  return batches;
}

export function readRouteOf(ref: SharedRef | null): ReadRoute | null {
  if (!ref) return { path: OWNER_READ_PATH, fields: {} };
  if ('token' in ref) return null;
  return { path: SHARED_READ_PATH, fields: { username: ref.username, slug: ref.slug, code: ref.code } };
}

function timeOf(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function bytesOf(value: unknown): number {
  const parsed = typeof value === 'string' || typeof value === 'number' ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function linkOf(value: unknown): ReadLink | null {
  if (typeof value !== 'object' || value === null) return null;
  const file = value as Record<string, unknown>;
  if (typeof file.id !== 'string' || typeof file.url !== 'string' || file.url === '') return null;
  return {
    id: file.id,
    url: file.url,
    expiresAtMs: timeOf(file.expiresAt),
    sizeBytes: bytesOf(file.sizeBytes),
    mime: typeof file.mime === 'string' ? file.mime : '',
  };
}

export function readLinksOf(body: unknown): readonly ReadLink[] {
  const files = typeof body === 'object' && body !== null ? (body as { readonly files?: unknown }).files : undefined;
  if (!Array.isArray(files)) return [];
  return files.flatMap((file) => {
    const link = linkOf(file);
    return link ? [link] : [];
  });
}
