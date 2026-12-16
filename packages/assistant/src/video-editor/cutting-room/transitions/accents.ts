import type { AccentColours, Rgb } from '../third-party/hyperframes/webgl';
import { layerTarget } from '../../mount/editor-root';

const CHANNEL_MAX = 255;
const HEX_RADIX = 16;
const SHORT_HEX_LENGTH = 3;
const FALLBACK: Rgb = [1, 1, 1];
const HEX_CHANNEL_STARTS = [0, 2, 4];
const HEX_CHANNEL_DIGITS = 2;

function tokenRgb(name: string): Rgb {
  const raw = getComputedStyle(layerTarget()).getPropertyValue(name).trim().replace('#', '');
  const hex = raw.length === SHORT_HEX_LENGTH ? [...raw].map((digit) => digit + digit).join('') : raw;
  const channels = HEX_CHANNEL_STARTS.map((at) => Number.parseInt(hex.slice(at, at + HEX_CHANNEL_DIGITS), HEX_RADIX) / CHANNEL_MAX);
  return channels.every((value) => Number.isFinite(value)) ? [channels[0], channels[1], channels[2]] : FALLBACK;
}

export function accentColours(): AccentColours {
  return { accent: tokenRgb('--accent'), dark: tokenRgb('--accent-ink'), bright: tokenRgb('--text') };
}
