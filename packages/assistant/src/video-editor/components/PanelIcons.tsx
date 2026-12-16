import { type IconProps, Svg } from './EditorIcons';

export { IconPlay } from './EditorIcons';

export const IconWidth = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.6 3.4v9.2M13.4 3.4v9.2" />
    <path d="M4.5 8h7" />
    <path d="M6.3 6.2 4.5 8l1.8 1.8M9.7 6.2 11.5 8l-1.8 1.8" />
  </Svg>
);

export const IconHeight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.4 2.6h9.2M3.4 13.4h9.2" />
    <path d="M8 4.5v7" />
    <path d="M6.2 6.3 8 4.5l1.8 1.8M6.2 9.7 8 11.5l1.8-1.8" />
  </Svg>
);

export const IconDepth = (p: IconProps) => (
  <Svg {...p}>
    <path d="m1.6 11.6 2.8 2.8" />
    <path d="m12.1 2.1 1.9 1.9" />
    <path d="M5.4 10.6 10.6 5.4" />
    <path d="m7.6 10.2-2.2.4.4-2.2M10.2 7.6l.4-2.2-2.2.4" />
  </Svg>
);

export const IconRadius = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.6 13.4h5.3a5.5 5.5 0 0 0 5.5-5.5V2.6" />
    <path d="m7.9 7.9 3.9 3.9" />
  </Svg>
);

export const IconLeaves = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="3" width="12.8" height="10" rx="1" />
    <path d="M5.9 3v10M10.1 3v10" />
  </Svg>
);

export const IconDoorSwingRight = (p: IconProps) => (
  <Svg {...p}>
    <g stroke="var(--motion-door)">
      <path d="M13.5 13.5H2" />
      <rect x="11.5" y="4" width="2" height="9.5" rx="0.5" />
      <path d="M11.5 4A9.5 9.5 0 0 0 2 13.5" />
    </g>
  </Svg>
);

export const IconDoorLeafHingedRight = (p: IconProps) => (
  <Svg {...p} data-icon="door-leaf" data-knob="left">
    <rect x="3.6" y="1.6" width="8.8" height="12.8" rx="0.8" stroke="var(--motion-door)" />
    <circle cx="5.9" cy="8" r="0.9" stroke="var(--motion-door)" />
  </Svg>
);

export const IconDoorLeafHingedLeft = (p: IconProps) => (
  <Svg {...p} data-icon="door-leaf" data-knob="right">
    <rect x="3.6" y="1.6" width="8.8" height="12.8" rx="0.8" stroke="var(--motion-door)" />
    <circle cx="10.1" cy="8" r="0.9" stroke="var(--motion-door)" />
  </Svg>
);

export const IconWardrobeLift = (p: IconProps) => (
  <Svg {...p} data-icon="wardrobe-lift">
    <path d="M2.4 1.8v6.4M13.6 1.8v6.4" stroke="var(--motion-door)" />
    <path d="M2.4 6.4 4.4 11.4h7.2l2-5" stroke="var(--motion-door)" />
    <path d="M8 11.4v2.8M6.6 14.2h2.8" stroke="var(--motion-door)" />
  </Svg>
);

export const IconDrawerPull = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="2" width="8" height="3.4" rx="0.7" stroke="var(--motion-drawer)" />
    <path d="M4 5.4 2.2 8.6M12 5.4 13.8 8.6" stroke="var(--motion-drawer)" />
    <rect x="2.2" y="8.6" width="11.6" height="5" rx="0.9" stroke="var(--motion-drawer)" />
    <path d="M6.1 11.1H9.9" stroke="var(--motion-drawer)" />
  </Svg>
);

export const IconCasing = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="5.4" width="12.8" height="5.4" rx="1" />
    <path d="M1.6 7.6h12.8" />
  </Svg>
);

export const IconThickness = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.6" y="3.2" width="12.8" height="3" rx="0.8" />
    <rect x="1.6" y="9" width="12.8" height="3.8" rx="0.8" />
  </Svg>
);

export const IconHidden = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.6 4.9C1.6 6 1 8 1 8s2.6 4.2 7 4.2c1.2 0 2.2-.3 3.1-.7" />
    <path d="M13.6 10.6C14.6 9.5 15 8 15 8s-2.6-4.2-7-4.2c-.5 0-1 .05-1.4.14" />
    <path d="M2 2l12 12" />
  </Svg>
);

export const IconLightOn = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2.6" width="12" height="3" rx="1" />
    <path d="M4.4 8v4M8 8.4v4.4M11.6 8v4" />
  </Svg>
);

export const IconLightOff = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="2.6" width="12" height="3" rx="1" />
    <path d="M2 13.4h12" />
  </Svg>
);

export const IconDividers = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2" y="1.8" width="12" height="12.4" rx="1" />
    <path d="M5.6 1.8v12.4M10.4 1.8v12.4" />
  </Svg>
);

export const IconCart = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.6 2.2h2l1.6 7.6h7.2l1.6-5.4H4.2" />
    <circle cx="6.2" cy="12.8" r="1" />
    <circle cx="11.6" cy="12.8" r="1" />
  </Svg>
);

export const IconSend = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14.2 1.8 7 9" />
    <path d="M14.2 1.8 9.8 14.2 7 9 1.8 6.2Z" />
  </Svg>
);

export const IconPhone = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.6 1.8 3.4 2.4c-.8.3-1.3 1.1-1.1 2 1.2 4.6 4.7 8.1 9.3 9.3.9.2 1.7-.3 2-1.1l.6-2.2-3-1.6-1.6 1.6a8 8 0 0 1-3.8-3.8L7.4 5Z" />
  </Svg>
);

export const IconDelete = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.6 4h10.8" />
    <path d="M6 4V2.6h4V4" />
    <path d="M4 4l.7 9.2a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9L12 4" />
    <path d="M6.6 6.8v4.6M9.4 6.8v4.6" />
  </Svg>
);

export const IconSelect = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.6" />
    <circle cx="8" cy="8" r="1.9" />
  </Svg>
);

export const IconSearch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="6.8" cy="6.8" r="4.2" />
    <path d="M9.9 9.9l3.3 3.3" />
  </Svg>
);

export const IconTurn = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.2 8.6A4.9 4.9 0 0 1 12.4 6" />
    <path d="M12.9 2.9v3.4H9.5" />
    <rect x="5.1" y="8.6" width="5.8" height="4.2" rx="0.6" />
  </Svg>
);

export const IconKeyframe = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.5L13.5 8 8 13.5 2.5 8z" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconUndo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 3.5L2.5 6.5l3 3" />
    <path d="M2.5 6.5h6.3a3.2 3.2 0 0 1 0 6.4H6.5" />
  </Svg>
);

export const IconRedo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.5 3.5l3 3-3 3" />
    <path d="M13.5 6.5H7.2a3.2 3.2 0 0 0 0 6.4h2.3" />
  </Svg>
);

export const IconClearAll = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 4h9.5M3.2 8h9.5M1.5 12h7.5M11.5 10.5l3 3M14.5 10.5l-3 3" />
  </Svg>
);

export const IconDuplicate = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5.4" y="5.4" width="8.8" height="8.8" rx="1.4" />
    <path d="M10.6 5.4V3.2a1.4 1.4 0 0 0-1.4-1.4H3.2a1.4 1.4 0 0 0-1.4 1.4v6a1.4 1.4 0 0 0 1.4 1.4h2.2" />
  </Svg>
);

export const IconInfo = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 7.2v4.2" />
    <path d="M8 4.8v.1" />
  </Svg>
);

export const IconExport = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.8v7.4" />
    <path d="M5.2 6.4 8 9.2l2.8-2.8" />
    <path d="M2.2 10.4v2.2a1.2 1.2 0 0 0 1.2 1.2h9.2a1.2 1.2 0 0 0 1.2-1.2v-2.2" />
  </Svg>
);

export const IconImport = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 9.2V1.8" />
    <path d="M5.2 4.6 8 1.8l2.8 2.8" />
    <path d="M2.2 10.4v2.2a1.2 1.2 0 0 0 1.2 1.2h9.2a1.2 1.2 0 0 0 1.2-1.2v-2.2" />
  </Svg>
);

export const IconPin = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.6 1.8 14.2 6.4l-2 .6-3.2 3.2-.5 2.6-4.7-4.7 2.6-.5L9.6 4.4Z" />
    <path d="M5.8 10.2 2.2 13.8" />
  </Svg>
);

export const IconResetCamera = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13.6 8a5.6 5.6 0 1 1-1.7-4" />
    <path d="M13.9 1.6v3h-3" />
  </Svg>
);

export const IconHome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 7.6 8 2.4l6 5.2" />
    <path d="M3.4 6.6v6.6a.8.8 0 0 0 .8.8h7.6a.8.8 0 0 0 .8-.8V6.6" />
    <path d="M6.4 14v-3.6a.8.8 0 0 1 .8-.8h1.6a.8.8 0 0 1 .8.8V14" />
  </Svg>
);

export const IconEyedropper = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14.1 1.9a2 2 0 0 1 0 2.8l-1.3 1.3-2.8-2.8 1.3-1.3a2 2 0 0 1 2.8 0Z" />
    <path d="M10 4.4 3.2 11.2a2 2 0 0 0-.5.9L2 15l2.9-.7a2 2 0 0 0 .9-.5l6.8-6.8" />
  </Svg>
);

export const IconView2D = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.2 2.4h11.6v11.2H2.2Z" />
    <path d="M4.6 11.2h6.8" />
  </Svg>
);

export const IconCube = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.2 13.4 5v5.6L8 13.4 2.6 10.6V5Z" />
    <path d="M2.6 5 8 7.8 13.4 5" />
    <path d="M8 7.8v5.6" />
    <path d="M5.1 3.6l5.6 2.8" />
  </Svg>
);

export const IconPdf = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.2 1.6H4.2a1.4 1.4 0 0 0-1.4 1.4v10a1.4 1.4 0 0 0 1.4 1.4h7.6a1.4 1.4 0 0 0 1.4-1.4V5.6Z" />
    <path d="M9.2 1.6v4h4.2" />
    <path d="M5.6 12V8h1.4a1.2 1.2 0 0 1 0 2.4H5.6" />
    <path d="M9.4 8v4M9.4 8h1.8M9.4 10h1.4" />
  </Svg>
);

export const IconErase = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.4 2.2 13.8 6.6 7.6 12.8H4.4L2.2 10.6a1.2 1.2 0 0 1 0-1.7Z" />
    <path d="M5.8 5.8 10.2 10.2" />
    <path d="M7.6 12.8h6.2" />
  </Svg>
);

export const IconBackGrooved = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.2 3v10.4M11.8 3v10.4" />
    <path d="M3.2 5.6h9.6" />
  </Svg>
);

export const IconBackPinned = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.2 4.8v8.6M11.8 4.8v8.6" />
    <path d="M2 3.4h12" />
    <path d="M4.2 2.2v2.4M11.8 2.2v2.4" />
  </Svg>
);

export const IconSpeak = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 6.2h2.4L7.6 3.4v9.2L4.4 9.8H2Z" />
    <path d="M10 6a3 3 0 0 1 0 4" />
    <path d="M12.2 4.1a6 6 0 0 1 0 7.8" />
  </Svg>
);

export const IconSpeakStop = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 6.2h2.4L7.6 3.4v9.2L4.4 9.8H2Z" />
    <path d="M10.4 6.4 14 10M14 6.4l-3.6 3.6" />
  </Svg>
);

export const IconLocate = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="3.4" />
    <path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8" />
    <circle cx="8" cy="8" r="0.9" />
  </Svg>
);

export const IconBanding = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 5.2h12v5.6H2z" />
    <path d="M2 5.2h1.6v5.6H2z" fill="currentColor" />
  </Svg>
);

export const IconDeduct = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.6 5.2h8.8v5.6H3.6z" />
    <path d="M1.6 4.4v7.2M14.4 4.4v7.2" />
  </Svg>
);

export const IconRule = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13.4 8a5.4 5.4 0 1 1-1.6-3.8" />
    <path d="M13.6 2.4v3.2h-3.2" />
  </Svg>
);

export const IconGroove = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.8 4.2h12.4v7.6H1.8z" />
    <path d="M5 4.2v3.2h6V4.2" />
  </Svg>
);

export const IconRefit = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.8v6.4" />
    <path d="M5.4 5.8 8 8.4l2.6-2.6" />
    <path d="M2.4 10.6h11.2v3.2H2.4z" />
  </Svg>
);

export const IconLedProfile = (p: IconProps) => (
  <Svg {...p}>
    <path data-glow="true" d="M2.4 5.6h11.2v1.8H2.4z" stroke="none" />
    <g data-rays="true">
      <path d="M4.2 10v2.4M8 10v3.4M11.8 10v2.4" />
    </g>
    <rect x="1.6" y="3" width="12.8" height="4.8" rx="1" />
  </Svg>
);

export const IconAccount = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="5.6" r="2.8" />
    <path d="M2.6 14.2c.7-2.8 2.8-4.3 5.4-4.3s4.7 1.5 5.4 4.3" />
  </Svg>
);

export const IconAccountOffline = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="5.6" r="2.8" />
    <path d="M2.6 14.2c.7-2.8 2.8-4.3 5.4-4.3s4.7 1.5 5.4 4.3" />
    <path d="M1.8 1.8 14.2 14.2" />
  </Svg>
);

export const IconSignOut = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.4 2.2H3.2a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1h3.2" />
    <path d="M10.4 4.8 13.6 8l-3.2 3.2" />
    <path d="M13.4 8H6" />
  </Svg>
);

export const IconFixed = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.4" y="7" width="9.2" height="7.2" rx="1.4" />
    <path d="M5.6 7V5.2a2.4 2.4 0 0 1 4.8 0V7" />
  </Svg>
);

export const IconLink = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.4 9.6 9.6 6.4" />
    <path d="M8.6 4.2 10 2.8a2.6 2.6 0 0 1 3.7 3.7l-1.4 1.4" />
    <path d="M7.4 11.8 6 13.2a2.6 2.6 0 0 1-3.7-3.7l1.4-1.4" />
  </Svg>
);

export const IconLinkOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8.6 4.2 10 2.8a2.6 2.6 0 0 1 3.7 3.7l-1.4 1.4" />
    <path d="M7.4 11.8 6 13.2a2.6 2.6 0 0 1-3.7-3.7l1.4-1.4" />
    <path d="M2.6 2.6 13.4 13.4" />
  </Svg>
);

export const IconLocked = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="7" width="10" height="7.2" rx="1.5" />
    <path d="M5.4 7V4.9a2.6 2.6 0 0 1 5.2 0V7" />
    <path d="M8 9.4v2.4" />
  </Svg>
);

export const IconUnlocked = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="7" width="10" height="7.2" rx="1.5" />
    <path d="M5.4 7V4.9a2.6 2.6 0 0 1 5.05-.85" />
  </Svg>
);

export const IconAlert = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.2 14.6 13.4H1.4Z" />
    <path d="M8 6.4v3.2M8 11.6v.1" />
  </Svg>
);

export const IconRename = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.6 2.6l2.8 2.8-7.6 7.6H3v-2.8z" />
    <path d="M9.2 4l2.8 2.8" />
  </Svg>
);

export const IconCloudSave = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.4 12.2H4a2.6 2.6 0 0 1-.4-5.2 4 4 0 0 1 7.7-1.1 3.2 3.2 0 0 1 .7 6.3h-.4" />
    <path d="M8 14.2V8.4" />
    <path d="M5.8 10.4 8 8.2l2.2 2.2" />
  </Svg>
);
