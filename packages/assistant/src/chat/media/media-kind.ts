import { mediaKindOf, type MediaKind } from '../../media/media-kinds';

export type ShownKind = Exclude<MediaKind, 'pdf'>;

const SAFE_ADDRESS: Readonly<Record<ShownKind, RegExp>> = {
  picture: /^(?:https?:|blob:|data:image\/(?:png|jpe?g|gif|webp|avif);)/i,
  video: /^(?:https?:|blob:|data:video\/(?:mp4|webm|ogg|quicktime);)/i,
};

export function shownKindOf(type: string | undefined): ShownKind | null {
  const kind = type ? mediaKindOf(type) : null;
  return kind === 'pdf' ? null : kind;
}

export function canShow(kind: ShownKind, url: string | undefined): url is string {
  return url !== undefined && SAFE_ADDRESS[kind].test(url);
}
