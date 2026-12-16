import { DEFAULT_MOTION, type TextMotion } from './motion/text-motion';
import { PLAIN_LOOK, type TextLook } from './text-look';

export const CAPTION_WHITE = '#ffffff';
export const CAPTION_YELLOW = '#ffd400';
const CAPTION_SOFT_WHITE = '#e0e0e0';
const CAPTION_INK = '#000000';
const CAPTION_BOX_SHADE = '#000000b3';
const CAPTION_SHADOW_SHADE = '#000000cc';
const CAPTION_SOFT_SHADE = '#00000099';

const THIN_OUTLINE_PER_BASE_SIZE = 0.05;
const STRONG_OUTLINE_PER_BASE_SIZE = 0.1;
const THICK_OUTLINE_PER_BASE_SIZE = 0.14;
const BOX_PADDING_PER_BASE_SIZE = 0.2;
const BOX_RADIUS_PER_BASE_SIZE = 0.2;
const WORD_BOX_PADDING_PER_BASE_SIZE = 0.1;
const WORD_BOX_RADIUS_PER_BASE_SIZE = 0.15;
const SHADOW_BLUR_PER_BASE_SIZE = 0.12;
const SHADOW_DROP_PER_BASE_SIZE = 0.06;
const SOFT_SHADOW_BLUR_PER_BASE_SIZE = 0.14;
const SOFT_SHADOW_DROP_PER_BASE_SIZE = 0.04;
const POP_WORD_MS = 600;
const BOUNCE_MS = 450;
const CLEAN_FADE_MS = 200;

const HEAVY_SANS_FONT_ID = 'montserrat';
const BOUNCY_FONT_ID = 'bebas-neue';
const CLEAN_FONT_ID = 'inter';

export interface CaptionStyleRow {
  readonly id: string;
  readonly name: string;
  readonly colour: string;
  readonly highlight: string;
  readonly look: TextLook;
  readonly fontId?: string;
  readonly motion?: TextMotion;
}

const thinOutline = { colour: CAPTION_INK, widthPerBaseSize: THIN_OUTLINE_PER_BASE_SIZE };
const strongOutline = { colour: CAPTION_INK, widthPerBaseSize: STRONG_OUTLINE_PER_BASE_SIZE };
const thickOutline = { colour: CAPTION_INK, widthPerBaseSize: THICK_OUTLINE_PER_BASE_SIZE };

export const CAPTION_STYLES: readonly CaptionStyleRow[] = [
  { id: 'plain', name: 'Plain', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, outline: thinOutline } },
  { id: 'box', name: 'Box', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, box: { colour: CAPTION_BOX_SHADE, paddingPerBaseSize: BOX_PADDING_PER_BASE_SIZE, radiusPerBaseSize: BOX_RADIUS_PER_BASE_SIZE } } },
  { id: 'word-box', name: 'Word box', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, outline: thinOutline, wordBox: { ink: CAPTION_INK, paddingPerBaseSize: WORD_BOX_PADDING_PER_BASE_SIZE, radiusPerBaseSize: WORD_BOX_RADIUS_PER_BASE_SIZE } } },
  { id: 'bold-caps', name: 'Bold caps', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, upperCase: true, bold: true, outline: strongOutline } },
  { id: 'shadow', name: 'Shadow', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, shadow: { colour: CAPTION_SHADOW_SHADE, blurPerBaseSize: SHADOW_BLUR_PER_BASE_SIZE, dropPerBaseSize: SHADOW_DROP_PER_BASE_SIZE } } },
  { id: 'outline', name: 'Outline', colour: CAPTION_WHITE, highlight: CAPTION_YELLOW, look: { ...PLAIN_LOOK, outline: thickOutline } },
  {
    id: 'pop',
    name: 'Pop',
    colour: CAPTION_WHITE,
    highlight: CAPTION_YELLOW,
    fontId: HEAVY_SANS_FONT_ID,
    look: { ...PLAIN_LOOK, upperCase: true, bold: true, outline: strongOutline },
    motion: { ...DEFAULT_MOTION, entrance: 'spring', unit: 'spoken', durationMs: POP_WORD_MS },
  },
  {
    id: 'bounce',
    name: 'Bounce',
    colour: CAPTION_WHITE,
    highlight: CAPTION_YELLOW,
    fontId: BOUNCY_FONT_ID,
    look: { ...PLAIN_LOOK, upperCase: true, outline: thickOutline },
    motion: { ...DEFAULT_MOTION, entrance: 'squash', unit: 'whole', durationMs: BOUNCE_MS },
  },
  {
    id: 'clean',
    name: 'Clean',
    colour: CAPTION_WHITE,
    highlight: CAPTION_SOFT_WHITE,
    fontId: CLEAN_FONT_ID,
    look: { ...PLAIN_LOOK, bold: true, shadow: { colour: CAPTION_SOFT_SHADE, blurPerBaseSize: SOFT_SHADOW_BLUR_PER_BASE_SIZE, dropPerBaseSize: SOFT_SHADOW_DROP_PER_BASE_SIZE } },
    motion: { ...DEFAULT_MOTION, entrance: 'fade', unit: 'whole', durationMs: CLEAN_FADE_MS },
  },
];

export const FIRST_CAPTION_STYLE: CaptionStyleRow = CAPTION_STYLES[0];

const STYLE_BY_ID = new Map(CAPTION_STYLES.map((row) => [row.id, row]));

export function captionStyle(id: string): CaptionStyleRow | undefined {
  return STYLE_BY_ID.get(id);
}
