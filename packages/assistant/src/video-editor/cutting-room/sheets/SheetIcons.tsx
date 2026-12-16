import { Svg, type IconProps } from '../host/icons';

export const IconKeep = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3.6 8.4 3.2 3 5.6-6.8" />
  </Svg>
);

export const IconResetValue = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 8a5 5 0 1 0 1.6-3.7" />
    <path d="M3 2.6v2.8h2.8" />
  </Svg>
);

export const IconApplyToAll = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2" width="8" height="8" rx="1.2" />
    <path d="M6 13.4h6.8a.6.6 0 0 0 .6-.6V6" />
  </Svg>
);

export const IconAlignLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h11M2.5 6.5h7M2.5 9.5h11M2.5 12.5h7" />
  </Svg>
);

export const IconAlignCentre = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h11M4.5 6.5h7M2.5 9.5h11M4.5 12.5h7" />
  </Svg>
);

export const IconAlignRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h11M6.5 6.5h7M2.5 9.5h11M6.5 12.5h7" />
  </Svg>
);
