import { type IconProps, Svg } from '../host/icons';

export const IconColour = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.6" />
    <path d="M8 2.4v11.2" />
  </Svg>
);

export const IconTransform = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.4" y="3.4" width="9.2" height="9.2" rx="0.8" />
    <path d="M1.6 1.6l2.6 2.6M14.4 14.4l-2.6-2.6" />
  </Svg>
);

export const IconEffects = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.8l1.5 3.6 3.7.4-2.8 2.5.8 3.7L8 10.1 4.8 12l.8-3.7-2.8-2.5 3.7-.4z" />
  </Svg>
);

export const IconFades = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.6 13l4-8h4.8l4 8" />
  </Svg>
);

export const IconEqualiser = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.4 2v12M8 2v12M12.6 2v12" />
    <path d="M1.8 10h3.2M6.4 5h3.2M11 8.6h3.2" />
  </Svg>
);

export const IconEditText = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.6 13.4l1-3.4 7-7 2.4 2.4-7 7z" />
  </Svg>
);

export const IconFromApp = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="4" width="12.8" height="9" rx="1.2" />
    <circle cx="8" cy="8.6" r="2.4" />
    <path d="M5.6 4l1-1.6h2.8l1 1.6" />
  </Svg>
);

export const IconBeats = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.6 8h2l1.4-4 2 8 2-10 2 9 1.4-3h2" />
  </Svg>
);

export const IconBeatAdd = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 2v12M9.4 8h5.2M12 5.4v5.2" />
  </Svg>
);

export const IconBeatRemove = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 2v12M9.4 8h5.2" />
  </Svg>
);

export const IconBeatsAgain = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3" />
  </Svg>
);

export const IconCaption = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="3" width="12.8" height="10" rx="1.2" />
    <path d="M4 9.4h5M10.6 9.4H12M4 11.2h2.4M8 11.2h4" />
  </Svg>
);
