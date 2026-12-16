import { findText } from '../model/text-items';
import type { TextPiece } from '../model/text-piece';
import type { AudioClip, Clip, Edit } from '../model/timeline';
import { findItem } from '../model/tracks';
import type { ToolSelection } from './tool-input';

export type Selected =
  | { readonly kind: 'none' }
  | { readonly kind: 'picture'; readonly itemId: string; readonly clip: Clip; readonly main: boolean }
  | { readonly kind: 'music'; readonly itemId: string; readonly clip: AudioClip }
  | { readonly kind: 'text'; readonly itemId: string; readonly piece: TextPiece };

const NONE: Selected = { kind: 'none' };

const RESOLVERS: Readonly<Record<ToolSelection['kind'], (film: Edit, itemId: string) => Selected>> = {
  none: () => NONE,
  picture: (film, itemId) => {
    const place = findItem(film, itemId);
    return place?.kind === 'video' ? { kind: 'picture', itemId, clip: place.item, main: place.main } : NONE;
  },
  music: (film, itemId) => {
    const place = findItem(film, itemId);
    return place?.kind === 'audio' ? { kind: 'music', itemId, clip: place.item } : NONE;
  },
  text: (film, itemId) => {
    const place = findText(film, itemId);
    return place ? { kind: 'text', itemId, piece: place.item } : NONE;
  },
};

export function selectedIn(film: Edit, selection: ToolSelection): Selected {
  return selection.kind === 'none' ? NONE : RESOLVERS[selection.kind](film, selection.itemId);
}
