import { type IconProps, Svg } from '../host/icons';

export const IconFilmStrip = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="3" width="12.8" height="10" rx="1.2" />
    <path d="M1.6 5.6h12.8M1.6 10.4h12.8M5.4 3v2.6M10.6 3v2.6M5.4 10.4V13M10.6 10.4V13" />
  </Svg>
);

export const IconTitleCard = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="2.6" width="12.8" height="10.8" rx="1.2" />
    <path d="M5 6h6M8 6v4.6" />
  </Svg>
);

export const IconLogo = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="2.6" width="12.8" height="10.8" rx="1.2" />
    <rect x="9.4" y="4.4" width="3.2" height="3.2" rx="0.6" />
  </Svg>
);

export const IconMusic = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 12V3.6l7-1.4v8.4" />
    <circle cx="4.4" cy="12" r="1.8" />
    <circle cx="11.4" cy="10.6" r="1.8" />
  </Svg>
);

export const IconExport = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.8v8.4M4.8 7 8 10.2 11.2 7" />
    <path d="M2.4 11v2.4h11.2V11" />
  </Svg>
);

export const IconPickFile = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 4.4h4l1.4 1.6H14v7.6H2Z" />
    <path d="M8 7.6v4M6 9.6h4" />
  </Svg>
);

export const IconPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 3v10M11 3v10" />
  </Svg>
);

export const IconSplit = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.6v12.8" />
    <rect x="1.6" y="4.4" width="4.4" height="7.2" rx="1" />
    <rect x="10" y="4.4" width="4.4" height="7.2" rx="1" />
  </Svg>
);

export const IconSound = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 6h2.6L8 3.2v9.6L4.6 10H2Z" />
    <path d="M10.4 5.6a3.4 3.4 0 0 1 0 4.8M12.4 3.8a6 6 0 0 1 0 8.4" />
  </Svg>
);

export const IconMuted = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 6h2.6L8 3.2v9.6L4.6 10H2Z" />
    <path d="M10.4 6l3.6 4M14 6l-3.6 4" />
  </Svg>
);

export const IconToPlayhead = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.6v12.8M3 8h3.4M4.6 6.4 6.4 8 4.6 9.6" />
  </Svg>
);

export const IconRemoveClip = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="3" width="12.8" height="10" rx="1.2" />
    <path d="M5 8h6" />
  </Svg>
);

export const IconSpeed = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.4 11.6a5.6 5.6 0 1 1 11.2 0" />
    <path d="M8 11.6l3-4" />
  </Svg>
);
