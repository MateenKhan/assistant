import { type IconProps, Svg } from '../host/icons';
import type { EffectKind } from '../text/text-style';

export const IconBold = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 2.5h4.5a2.5 2.5 0 0 1 0 5H4.5Z" />
    <path d="M4.5 7.5h5a3 3 0 0 1 0 6h-5Z" />
  </Svg>
);

export const IconItalic = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 2.5h5M4 13.5h5M10 2.5 6 13.5" />
  </Svg>
);

export const IconCapitals = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 13.5 4.5 3l3 10.5M2.5 10h4" />
    <path d="M8.5 13.5 11.5 3l3 10.5M9.5 10h4" />
  </Svg>
);

export const IconTextBackground = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3.5" width="13" height="9" rx="2" fill="currentColor" fillOpacity="0.35" />
    <path d="M5 10.5 8 5l3 5.5M6 8.5h4" />
  </Svg>
);

export const IconTextBorder = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3.5" width="13" height="9" rx="4.5" />
  </Svg>
);

export const IconLetterOutline = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 14 7 2h2l4 12h-2.5l-1-3h-3l-1 3Z" />
    <path d="M7.2 8.5h1.6L8 6Z" />
  </Svg>
);

export const IconSolidColour = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.5" fill="currentColor" />
  </Svg>
);

export const IconFlowing = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 6c2-2 4-2 6.5 0s4.5 2 6.5 0M1.5 10.5c2-2 4-2 6.5 0s4.5 2 6.5 0" />
  </Svg>
);

export const IconNoEffect = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M4 12 12 4" />
  </Svg>
);

export const IconGlow = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
  </Svg>
);

export const IconDepth = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2" width="8.5" height="8.5" rx="1" />
    <path d="M10.5 2 14 5.5V14H5.5L2 10.5M10.5 10.5 14 14" />
  </Svg>
);

export const IconNeon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="4" width="13" height="8" rx="4" />
    <rect x="4" y="6.5" width="8" height="3" rx="1.5" />
  </Svg>
);

export const IconEachLine = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 3.5h12M2 8h8M2 12.5h10" />
  </Svg>
);

export type PanelIcon = (props: IconProps) => JSX.Element;

export const EFFECT_ICONS: Readonly<Record<EffectKind, PanelIcon>> = {
  glow: IconGlow,
  outline: IconLetterOutline,
  depth: IconDepth,
  neon: IconNeon,
};
