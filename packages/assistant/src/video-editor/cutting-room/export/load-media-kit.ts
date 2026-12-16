export type MediaKit = typeof import('./media-kit');

export class MediaKitMissing extends Error {}

let loading: Promise<MediaKit> | null = null;

export function loadMediaKit(): Promise<MediaKit> {
  loading ??= import('./media-kit').catch((error: unknown) => {
    loading = null;
    throw new MediaKitMissing(error instanceof Error ? error.message : String(error));
  });
  return loading;
}
