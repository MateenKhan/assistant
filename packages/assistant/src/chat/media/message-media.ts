import type { MessageImage, MessageVideo } from '../messages/message-types';
import { mediaKindOf } from './media-kind';

export type KeptFile = { readonly name: string; readonly type?: string; readonly previewUrl?: string; readonly preview?: string };

export type MessageMedia = { images?: readonly MessageImage[]; videos?: readonly MessageVideo[] };

export function messageMedia(files: readonly (KeptFile & { readonly size?: number })[] | undefined): MessageMedia {
  const all = (files ?? []).map((file) => ({ video: mediaKindOf(file.type) === 'video', item: { name: file.name, url: file.previewUrl ?? file.preview ?? '' } }));
  const images = all.filter(({ video }) => !video).map(({ item }) => item);
  const videos = all.filter(({ video }) => video).map(({ item }) => item);
  return { ...(images.length > 0 ? { images } : {}), ...(videos.length > 0 ? { videos } : {}) };
}
