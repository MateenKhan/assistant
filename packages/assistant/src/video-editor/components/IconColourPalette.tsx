import { useId } from 'react';
import { Svg, type IconProps } from './EditorIcons';

const DEFAULT_SIZE_PX = 16;
const VIEW_BOX = '0 0 24 24';
const PALETTE_LIGHT_BLUE = '#38bdf8';
const PALETTE_DEEP_BLUE = '#0284c7';
const HANDLE_LIGHT_WOOD = '#b45309';
const HANDLE_DARK_WOOD = '#78350f';
const BRISTLE_TIP_YELLOW = '#fef08a';
const BRISTLE_ROOT_AMBER = '#f59e0b';
const BRUSH_SHADOW_BLACK = '#000000';
const THUMB_HOLE_WHITE = '#ffffff';
const PAINT_RED = '#ef4444';
const PAINT_GREEN = '#22c55e';
const PAINT_YELLOW = '#fbbf24';
const FERRULE_SILVER = '#e2e8f0';
const FERRULE_EDGE_GREY = '#94a3b8';
const ID_SEPARATOR = /:/g;

export default function IconColourPalette({ size = DEFAULT_SIZE_PX, ...rest }: IconProps): JSX.Element {
  const id = useId().replace(ID_SEPARATOR, '');
  const palette = `${id}-palette`;
  const handle = `${id}-handle`;
  const bristles = `${id}-bristles`;
  const shadow = `${id}-shadow`;
  return (
    <Svg size={size} viewBox={VIEW_BOX} stroke="none" strokeWidth={undefined} {...rest}>
      <defs>
        <linearGradient id={palette} x1="2" y1="2" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={PALETTE_LIGHT_BLUE} />
          <stop offset="100%" stopColor={PALETTE_DEEP_BLUE} />
        </linearGradient>
        <linearGradient id={handle} x1="16" y1="11" x2="19" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={HANDLE_LIGHT_WOOD} />
          <stop offset="100%" stopColor={HANDLE_DARK_WOOD} />
        </linearGradient>
        <linearGradient id={bristles} x1="15" y1="5" x2="20" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={BRISTLE_TIP_YELLOW} />
          <stop offset="100%" stopColor={BRISTLE_ROOT_AMBER} />
        </linearGradient>
        <filter id={shadow} x="-20%" y="-20%" width="150%" height="150%">
          <feDropShadow dx="-0.4" dy="0.4" stdDeviation="0.5" floodColor={BRUSH_SHADOW_BLACK} floodOpacity="0.35" />
        </filter>
      </defs>
      <g stroke="none">
        <path
          d="M12 2.2C6.5 2.2 2.5 6.4 2.5 11.8c0 4.8 3.2 8 6.4 8 1.4 0 2.1-.8 2.1-1.8 0-.6-.2-1.1-.2-1.6 0-1.1.9-1.9 2-1.9h1.2c3.8 0 6.5-2.6 6.5-6.5 0-4.5-4.2-8-8.5-8Z"
          fill={`url(#${palette})`}
        />
        <ellipse cx="12" cy="12.6" rx="1.6" ry="1.6" fill={THUMB_HOLE_WHITE} />
        <circle cx="5.8" cy="11.4" r="1.6" fill={PAINT_RED} />
        <circle cx="7.8" cy="6.8" r="1.6" fill={PAINT_GREEN} />
        <circle cx="12.6" cy="4.8" r="1.6" fill={PAINT_YELLOW} />
        <g filter={`url(#${shadow})`}>
          <path
            d="M17 11.2h1.6c.5 0 .9.4.9.9v6.8c0 .8-.7 1.3-1.7 1.3s-1.7-.5-1.7-1.3v-6.8c0-.5.4-.9.9-.9Z"
            fill={`url(#${handle})`}
          />
          <rect x="16" y="9.2" width="3.6" height="2" rx="0.5" fill={FERRULE_SILVER} stroke={FERRULE_EDGE_GREY} strokeWidth="0.4" />
          <path
            d="M16 9.2h3.6c.3 0 .5-.2.6-.5l.9-2.8c.2-.6-.2-1.1-.8-1.1h-4.4c-.6 0-1 .5-.8 1.1l.9 2.8c.1.3.3.5.6.5Z"
            fill={`url(#${bristles})`}
          />
        </g>
      </g>
    </Svg>
  );
}
