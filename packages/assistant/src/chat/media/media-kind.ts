export type MediaKind = 'picture' | 'video';

const KIND_STARTS: Readonly<Record<MediaKind, string>> = { picture: 'image/', video: 'video/' };

const SAFE_ADDRESS: Readonly<Record<MediaKind, RegExp>> = {
  picture: /^(?:https?:|blob:|data:image\/(?:png|jpe?g|gif|webp|avif);)/i,
  video: /^(?:https?:|blob:|data:video\/(?:mp4|webm|ogg|quicktime);)/i,
};

export function mediaKindOf(type: string | undefined): MediaKind | null {
  if (!type) return null;
  if (type.startsWith(KIND_STARTS.video)) return 'video';
  return type.startsWith(KIND_STARTS.picture) ? 'picture' : null;
}

export function canShow(kind: MediaKind, url: string | undefined): url is string {
  return url !== undefined && SAFE_ADDRESS[kind].test(url);
}
