import type { TextBox, TextLook, TextOutline } from './text-look';
import type { TextBackground, TextBorder, TextLetterOutline, TextStyle } from './text-style';

const PERCENT = 100;
const BOTH_SIDES = 2;

function styleBox(background: TextBackground, border: TextBorder | null | undefined): TextBox {
  return {
    colour: background.colour,
    paddingPerBaseSize: background.paddingPercent / PERCENT,
    radiusPerBaseSize: 0,
    opacityShare: background.opacityPercent / PERCENT,
    roundnessShare: background.roundnessPercent / PERCENT,
    border: border ? { colour: border.colour, widthPerBaseSize: border.widthPercent / PERCENT } : null,
  };
}

function styleOutline(outline: TextLetterOutline): TextOutline {
  return { colour: outline.colour, widthPerBaseSize: outline.sizePercent / PERCENT };
}

export function styledLook(look: TextLook, style: TextStyle): TextLook {
  if (!style.background && !style.outline && style.upperCase !== true) return look;
  return {
    ...look,
    upperCase: look.upperCase || style.upperCase === true,
    box: style.background ? styleBox(style.background, style.border) : look.box,
    outline: style.outline ? styleOutline(style.outline) : look.outline,
  };
}

export function boxRadius(box: TextBox, inkHeight: number, baseSize: number): number {
  const padding = box.paddingPerBaseSize * baseSize;
  if (box.roundnessShare === undefined) return box.radiusPerBaseSize * baseSize;
  const half = (inkHeight + BOTH_SIDES * padding) / BOTH_SIDES;
  return Math.min(half, Math.max(0, box.roundnessShare) * half);
}
