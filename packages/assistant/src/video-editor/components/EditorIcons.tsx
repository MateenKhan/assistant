import { lazy, Suspense, type SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const STROKE_WIDTH_ON_16_GRID = 1;
const STROKE_WIDTH_ON_24_GRID = 1.5;

export function Svg({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_WIDTH_ON_16_GRID}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-registry="icons"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconObjects = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.5 14.5 5 8 8.5 1.5 5Z" />
    <path d="M1.5 8 8 11.5 14.5 8" />
    <path d="M1.5 11 8 14.5 14.5 11" />
  </Svg>
);

export const IconDimensions = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="5.5" width="13" height="5" rx="1" />
    <path d="M4.5 5.5v2M7 5.5v3M9.5 5.5v2M12 5.5v3" />
  </Svg>
);

export const IconDoorSwingLeft = (p: IconProps) => (
  <Svg {...p}>
    <g stroke="var(--motion-door)">
      <path d="M2.5 13.5H14" />
      <rect x="2.5" y="4" width="2" height="9.5" rx="0.5" />
      <path d="M4.5 4A9.5 9.5 0 0 1 14 13.5" />
    </g>
  </Svg>
);

export const IconVisible = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8Z" />
    <circle cx="8" cy="8" r="2" />
  </Svg>
);

export const IconShelves = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="1.5" width="11" height="13" rx="1" />
    <path d="M2.5 6h11M2.5 10h11" />
  </Svg>
);

export const IconDrill = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" />
    <circle cx="5.5" cy="5.5" r="1" />
    <circle cx="10.5" cy="5.5" r="1" />
    <circle cx="5.5" cy="10.5" r="1" />
    <path d="M10.5 9v3M9 10.5h3" />
  </Svg>
);

export const IconMirror = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="1.5" width="9" height="13" rx="4.5" />
    <path d="M6 5.5v3" />
  </Svg>
);

type DrawnIconProps = Omit<IconProps, 'ref'>;

const ColourPalette = lazy<(p: DrawnIconProps) => JSX.Element>(() => import('./IconColourPalette').catch(() => ({ default: Svg })));

export const IconFinish = (p: IconProps) => (
  <Suspense fallback={<Svg {...p} />}>
    <ColourPalette {...(p as DrawnIconProps)} />
  </Suspense>
);

export const IconCutting = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="4.5" cy="11.5" r="2" />
    <circle cx="11.5" cy="11.5" r="2" />
    <path d="M5.8 10 12.5 1.5M10.2 10 3.5 1.5" />
  </Svg>
);

export const IconOrder = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 1.5h9v13l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1Z" />
    <path d="M6 5.5h4M6 8.5h4" />
  </Svg>
);

export const IconShare = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="3.5" r="2" />
    <circle cx="4" cy="8" r="2" />
    <circle cx="12" cy="12.5" r="2" />
    <path d="M5.8 7 10.2 4.5M5.8 9l4.4 2.5" />
  </Svg>
);

export const IconDisplay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 4.5H4M8 4.5h6.5M1.5 11.5h7M12.5 11.5h2" />
    <circle cx="6" cy="4.5" r="2" />
    <circle cx="10.5" cy="11.5" r="2" />
  </Svg>
);

export const IconAdd = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
    <path d="M8 5.5v5M5.5 8h5" />
  </Svg>
);

export const IconWarning = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2 14.5 13.5h-13Z" />
    <path d="M8 6.5V10M8 11.75v.01" />
  </Svg>
);

export const IconRetry = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14 8a6 6 0 1 1-6-6c1.7 0 3.3.7 4.5 1.8L14 5.3" />
    <path d="M14 2v3.3h-3.3" />
  </Svg>
);

export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
  </Svg>
);

export const IconCamera = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 5h2.3L6 3h4l1.2 2h2.3a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
    <circle cx="8" cy="9" r="2.5" />
  </Svg>
);

export const IconArchive = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="2.5" width="13" height="3" rx="0.8" />
    <path d="M2.5 5.5v7a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-7" />
    <path d="M6.5 8.5h3" />
  </Svg>
);

export const IconAr = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 6.4A1.4 1.4 0 0 1 2.9 5h10.2a1.4 1.4 0 0 1 1.4 1.4v3.7a1.4 1.4 0 0 1-1.4 1.4h-2.4L8 9.5l-2.7 2H2.9a1.4 1.4 0 0 1-1.4-1.4Z" />
    <path d="M5.5 2.5 8 4.2l2.5-1.7" />
  </Svg>
);

export const IconSettings = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2.4" />
    <path d="M12.9 9.8a1.1 1.1 0 0 0 .22 1.21l.04.04a1.33 1.33 0 1 1-1.88 1.88l-.04-.04a1.1 1.1 0 0 0-1.21-.22 1.1 1.1 0 0 0-.66 1v.11a1.33 1.33 0 0 1-2.66 0v-.06a1.1 1.1 0 0 0-.72-1 1.1 1.1 0 0 0-1.21.22l-.04.04a1.33 1.33 0 1 1-1.88-1.88l.04-.04a1.1 1.1 0 0 0 .22-1.21 1.1 1.1 0 0 0-1-.66h-.11a1.33 1.33 0 1 1 0-2.66h.06a1.1 1.1 0 0 0 1-.72 1.1 1.1 0 0 0-.22-1.21l-.04-.04a1.33 1.33 0 1 1 1.88-1.88l.04.04a1.1 1.1 0 0 0 1.21.22h.05a1.1 1.1 0 0 0 .66-1v-.11a1.33 1.33 0 0 1 2.66 0v.06a1.1 1.1 0 0 0 .66 1 1.1 1.1 0 0 0 1.21-.22l.04-.04a1.33 1.33 0 1 1 1.88 1.88l-.04.04a1.1 1.1 0 0 0-.22 1.21v.05a1.1 1.1 0 0 0 1 .66h.11a1.33 1.33 0 0 1 0 2.66h-.06a1.1 1.1 0 0 0-1 .66Z" />
  </Svg>
);

export const IconOrigin = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 11.5v-9M4.5 11.5h9M4.5 11.5 2 14" />
    <path d="M3 4 4.5 2.5 6 4" />
    <path d="M12 10l1.5 1.5L12 13" />
  </Svg>
);

export const IconFigure = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="3.5" r="2" />
    <path d="M8 6.5v5" />
    <path d="M4.5 7.5 8 8.5l3.5-1" />
    <path d="M5.5 14.5 8 11.5l2.5 3" />
  </Svg>
);

export const IconChevron = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </Svg>
);

export const IconView3D = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.5 14 4.75v6.5L8 14.5 2 11.25v-6.5Z" />
    <path d="M2 4.75 8 8l6-3.25" />
    <path d="M8 8v6.5" />
  </Svg>
);

export const IconUnits = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="5.5" width="13" height="5" rx="1" />
    <path d="M4.5 5.5v2M7 5.5v3M9.5 5.5v2M12 5.5v3" />
  </Svg>
);

export const IconFloor = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 4.5h5l4 9h-13Z" />
    <path d="M3.7 9h8.6" />
    <path d="M8 4.5v9" />
  </Svg>
);

export const IconPlinth = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="1.5" width="11" height="10" rx="0.8" />
    <path d="M8 1.5v10" />
    <path d="M3.5 11.5v3h9v-3Z" />
  </Svg>
);

export const IconMasonry = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3.5" width="13" height="9" rx="0.8" />
    <path d="M1.5 6.5h13M1.5 9.5h13" />
    <path d="M8 3.5v3M5 6.5v3M11 6.5v3M8 9.5v3" />
  </Svg>
);

export const IconDetail1 = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 8h11" />
    <path d="M2.5 6v4M13.5 6v4" />
  </Svg>
);

export const IconDetail2 = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 5.5h11M2.5 10.5h11" />
    <path d="M2.5 4v3M13.5 4v3M2.5 9v3M13.5 9v3" />
  </Svg>
);

export const IconDetail3 = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11" />
    <path d="M2.5 2.25v2.5M13.5 2.25v2.5M2.5 6.75v2.5M13.5 6.75v2.5M2.5 11.25v2.5M13.5 11.25v2.5" />
  </Svg>
);

export const IconJoystick = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="3.5" r="2" />
    <path d="M8 5.5v5" />
    <path d="M5 13.5v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M2.5 13.5h11" />
  </Svg>
);

export const IconList = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 4h8.5M6 8h8.5M6 12h8.5" />
    <circle cx="2.5" cy="4" r="0.5" fill="currentColor" />
    <circle cx="2.5" cy="8" r="0.5" fill="currentColor" />
    <circle cx="2.5" cy="12" r="0.5" fill="currentColor" />
  </Svg>
);

export const IconPriceTag = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8.5 1.5h6v6l-6.6 6.6a1.4 1.4 0 0 1-2 0l-4-4a1.4 1.4 0 0 1 0-2Z" />
    <circle cx="11.5" cy="4.5" r="0.75" />
  </Svg>
);

export const IconChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </Svg>
);

export const IconArrowRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 8h11M9.5 4l4 4-4 4" />
  </Svg>
);

export const IconChevronLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 3.5 5.5 8l4.5 4.5" />
  </Svg>
);

export const IconChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 6 8 10.5 12.5 6" />
  </Svg>
);

export const IconChevronUp = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 10 8 5.5l4.5 4.5" />
  </Svg>
);

export const IconDocument = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.5 1.5h-5A1.5 1.5 0 0 0 3 3v10a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 13 13V5.5Z" />
    <path d="M9.5 1.5v4H13" />
  </Svg>
);

export const IconVideo = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="4.5" width="9" height="7" rx="1.5" />
    <path d="M10.5 7.5 14.5 5.5v5l-4-2Z" />
  </Svg>
);

export const IconStopRecording = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconRuleCheck = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 2.5h1.5a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1H6" />
    <rect x="6" y="1.5" width="4" height="2" rx="0.5" />
    <path d="m5.75 9 1.5 1.5 3-3.25" />
  </Svg>
);

export const IconHamburger = ({ size = 20, ...rest }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={STROKE_WIDTH_ON_24_GRID}
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const IconHandle = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 2.5v11" />
    <path d="M6.5 4.5h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3" />
  </Svg>
);

export const IconHinge = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="4.5" cy="8" r="2.5" />
    <path d="M7 8h3.5" />
    <rect x="10.5" y="4.5" width="3" height="7" rx="0.8" />
  </Svg>
);

export const IconPinSupport = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="4.5" width="12" height="2" rx="0.5" />
    <path d="M4.5 6.5v3H7" />
    <path d="M11.5 6.5v3H9" />
  </Svg>
);

export const IconRail = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 3.5h13" />
    <path d="M8 3.5V6" />
    <path d="M8 6 13.5 11.5h-11Z" />
  </Svg>
);

export const IconSocket = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 3v10" />
    <path d="M4.5 5.5h5a2.5 2.5 0 0 1 0 5h-5Z" />
  </Svg>
);

export const IconLight = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="3" width="11" height="3" rx="1" />
    <path d="M4.5 8.5v2M8 8.5V12M11.5 8.5v2" />
  </Svg>
);

export const IconTick = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3.5 8.5 3 3 6-7" />
  </Svg>
);

export const IconCupboard = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="1.5" width="11" height="13" rx="1" />
    <path d="M8 1.5v13" />
    <path d="M6.25 7v2M9.75 7v2" />
  </Svg>
);

export const IconGlossary = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12.8V3.2a1.7 1.7 0 0 1 1.7-1.7h8.8v13H4.7a1.7 1.7 0 0 1 0-3.4h8.8" />
    <path d="M6.5 5h4M6.5 7.5H9" />
  </Svg>
);

export const IconHelp = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.5" />
    <path d="M6.1 6A2 2 0 0 1 10 6.7c0 1.3-2 2-2 2" />
    <path d="M8 11.5v.01" />
  </Svg>
);

export const IconAnchorPoint = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 5.5h8v8h-8Z" />
    <path d="M2.5 5.5l3-3h8v8l-3 3M10.5 5.5l3-3" />
    <circle cx="6.5" cy="9.5" r="1" fill="currentColor" />
  </Svg>
);

export const ICONS = {
  cupboard: IconCupboard,
  objects: IconObjects,
  rules: IconRuleCheck,
  mirror: IconMirror,
  finish: IconFinish,
  cutting: IconCutting,
  order: IconOrder,
  hardware: IconHandle,
  joinery: IconDrill,
  limits: IconCupboard,
  units: IconUnits,
  graphics: IconDisplay,
  light: IconLight,
  video: IconVideo,
  joystick: IconJoystick,
  glossary: IconGlossary,
  'glossary-link': IconHelp,
  prices: IconPriceTag,
  dimensions: IconDimensions,
  validation: IconList,
  share: IconShare,
  reset: IconRetry,
  build: IconAnchorPoint,
} as const;

export type IconName = keyof typeof ICONS;

export function iconFor(name: IconName): (props: IconProps) => JSX.Element {
  return ICONS[name];
}

export function glyphOf(name: IconName): IconName {
  const glyph = ICONS[name];
  return (Object.keys(ICONS) as IconName[]).find((key) => ICONS[key] === glyph) ?? name;
}

export const IconLock = (p: IconProps) => (
  <Svg strokeLinecap="butt" strokeLinejoin="miter" strokeWidth={undefined} {...p}>
    <rect x="3" y="7" width="10" height="7.2" rx="1.5" />
    <path d="M5.4 7V4.9a2.6 2.6 0 0 1 5.2 0V7" />
  </Svg>
);

export const IconMusicMaker = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.2" />
    <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.2" />
    <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.2" />
    <rect x="9" y="9" width="5.5" height="5.5" rx="1.2" />
  </Svg>
);

export const IconPresets = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 4H3M7 4h7.5M1.5 8H9M13 8h1.5M1.5 12H5M9 12h5.5" />
    <circle cx="5" cy="4" r="2" />
    <circle cx="11" cy="8" r="2" />
    <circle cx="7" cy="12" r="2" />
  </Svg>
);

export const IconFrameRate = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3" width="13" height="10" rx="1.2" />
    <path d="M5 6l2 2-2 2M9 6l2 2-2 2" />
  </Svg>
);

export const IconFilmLength = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.5 11.5h-4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1H10a1 1 0 0 1 1 1v3" />
    <path d="M4.5 1.5v2M7.5 1.5v2M4.5 9.5v2" />
    <circle cx="11" cy="11" r="3.5" />
    <path d="M11 9.2V11l1.2.8" />
  </Svg>
);

export const IconLibraryPlus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 4.5v-2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-2" />
    <rect x="1.5" y="4.5" width="10" height="10" rx="1" />
    <path d="M6.5 7.5v4M4.5 9.5h4" />
  </Svg>
);

export const IconPlay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 2.5 13.5 8 5 13.5Z" />
  </Svg>
);

export const IconDownload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 11v2A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </Svg>
);

export const IconEditFilm = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3" width="13" height="10" rx="1.2" />
    <path d="M1.5 5.5h13M1.5 10.5h13M5.5 3v2.5M10.5 3v2.5M5.5 10.5V13M10.5 10.5V13" />
  </Svg>
);

export const IconBooms = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2" />
    <path d="M4.8 4.8a4.5 4.5 0 0 0 0 6.4M11.2 4.8a4.5 4.5 0 0 1 0 6.4" />
    <path d="M2.6 2.6a7.6 7.6 0 0 0 0 10.8M13.4 2.6a7.6 7.6 0 0 1 0 10.8" />
  </Svg>
);

export const IconPlus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.5v11M2.5 8h11" />
  </Svg>
);
