import { captionStyle, FIRST_CAPTION_STYLE } from './caption-styles';
import { FIRST_FONT, fontRow } from './font-catalogue';
import type { TextLook } from './text-look';
import type { CaptionFields, TextItem } from './text-item';

export const DEFAULT_CAPTION_WORDS = 'Your caption here';

const CAPTION_FONT_ID = 'montserrat';

export type CaptionItem = TextItem & { readonly caption: CaptionFields };

export const DEFAULT_CAPTION_ITEM: CaptionItem = {
  words: DEFAULT_CAPTION_WORDS,
  fontId: fontRow(CAPTION_FONT_ID)?.id ?? FIRST_FONT.id,
  colour: FIRST_CAPTION_STYLE.colour,
  align: 'centre',
  caption: { styleId: FIRST_CAPTION_STYLE.id, highlight: FIRST_CAPTION_STYLE.highlight },
};

export function isCaption(item: TextItem): item is CaptionItem {
  return item.caption !== undefined;
}

export function captionLook(item: TextItem): TextLook | null {
  if (!item.caption) return null;
  return (captionStyle(item.caption.styleId) ?? FIRST_CAPTION_STYLE).look;
}
