import { NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { CAPTION_YELLOW } from './caption-styles';
import { DEFAULT_MOTION, type TextMotion } from './motion/text-motion';
import { DEFAULT_TEXT_COLOUR, DEFAULT_TEXT_WORDS, type TextAlignment, type TextItem } from './text-item';
import { DEFAULT_EFFECT_SIZE_PERCENT, PLAIN_STYLE, type TextStyle } from './text-style';

export interface TitleTemplate {
  readonly id: string;
  readonly name: string;
  readonly words: string;
  readonly fontId: string;
  readonly colour: string;
  readonly align: TextAlignment;
  readonly style: TextStyle;
  readonly motion: TextMotion;
  readonly placement: Placement;
}

const GLOW_SHADE = '#000000';
const TITLE_CARD_SCALE_PERCENT = 70;
const LOWER_THIRD_SCALE_PERCENT = 35;
const LOWER_THIRD_X_SHORT_SIDES = -0.35;
const LOWER_THIRD_Y_SHORT_SIDES = 0.3;
const BIG_WORD_SCALE_PERCENT = 95;
const QUOTE_SCALE_PERCENT = 65;
const END_CARD_SCALE_PERCENT = 70;
const SLOW_MS = 1500;
const QUICK_MS = 600;
const STRONG_PERCENT = 80;

export const TITLE_TEMPLATES: readonly TitleTemplate[] = [
  {
    id: 'title-card',
    name: 'Title card',
    words: 'Your title',
    fontId: 'playfair-display',
    colour: DEFAULT_TEXT_COLOUR,
    align: 'centre',
    style: { ...PLAIN_STYLE, bold: true },
    motion: { ...DEFAULT_MOTION, entrance: 'ascend', unit: 'letter' },
    placement: { ...NEUTRAL_PLACEMENT, scalePercent: TITLE_CARD_SCALE_PERCENT },
  },
  {
    id: 'lower-third',
    name: 'Lower third',
    words: 'Name Surname',
    fontId: 'montserrat',
    colour: DEFAULT_TEXT_COLOUR,
    align: 'left',
    style: { ...PLAIN_STYLE, bold: true, effect: { kind: 'depth', colour: GLOW_SHADE, sizePercent: DEFAULT_EFFECT_SIZE_PERCENT } },
    motion: { ...DEFAULT_MOTION, entrance: 'block', unit: 'whole', when: 'both' },
    placement: { ...NEUTRAL_PLACEMENT, scalePercent: LOWER_THIRD_SCALE_PERCENT, x: LOWER_THIRD_X_SHORT_SIDES, y: LOWER_THIRD_Y_SHORT_SIDES },
  },
  {
    id: 'big-word',
    name: 'Big word',
    words: 'WOW',
    fontId: 'bebas-neue',
    colour: CAPTION_YELLOW,
    align: 'centre',
    style: PLAIN_STYLE,
    motion: { ...DEFAULT_MOTION, entrance: 'stomp', unit: 'whole', durationMs: QUICK_MS, addOn: 'pulse', intensityPercent: STRONG_PERCENT },
    placement: { ...NEUTRAL_PLACEMENT, scalePercent: BIG_WORD_SCALE_PERCENT },
  },
  {
    id: 'quote',
    name: 'Quote',
    words: '“Your quote here”',
    fontId: 'cormorant-garamond',
    colour: DEFAULT_TEXT_COLOUR,
    align: 'centre',
    style: { ...PLAIN_STYLE, italic: true },
    motion: { ...DEFAULT_MOTION, entrance: 'fade', unit: 'word', durationMs: SLOW_MS },
    placement: { ...NEUTRAL_PLACEMENT, scalePercent: QUOTE_SCALE_PERCENT },
  },
  {
    id: 'end-card',
    name: 'End card',
    words: 'Thanks for watching',
    fontId: 'great-vibes',
    colour: DEFAULT_TEXT_COLOUR,
    align: 'centre',
    style: { ...PLAIN_STYLE, effect: { kind: 'glow', colour: CAPTION_YELLOW, sizePercent: DEFAULT_EFFECT_SIZE_PERCENT } },
    motion: { ...DEFAULT_MOTION, entrance: 'typewriter', unit: 'letter', durationMs: SLOW_MS },
    placement: { ...NEUTRAL_PLACEMENT, scalePercent: END_CARD_SCALE_PERCENT },
  },
];

export function templateItem(template: TitleTemplate, current: TextItem): TextItem {
  const words = current.words === DEFAULT_TEXT_WORDS ? template.words : current.words;
  return { words, fontId: template.fontId, colour: template.colour, align: template.align, style: template.style, motion: template.motion };
}
