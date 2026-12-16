import { type IconProps, Svg } from '../../components/EditorIcons';

export const IconRazor = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="4.5" cy="11.5" r="2" />
    <circle cx="11.5" cy="11.5" r="2" />
    <path d="M5.8 10 12.5 1.5M10.2 10 3.5 1.5" />
  </Svg>
);

export const IconMagnet = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 2.5h3V8a2 2 0 0 0 4 0V2.5h3V8A5 5 0 0 1 3 8Z" />
    <path d="M3 5.5h3M10 5.5h3" />
  </Svg>
);

export const IconFitWidth = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 3v10M14.5 3v10" />
    <path d="M4.5 8h7M6.5 6l-2 2 2 2M9.5 6l2 2-2 2" />
  </Svg>
);

export const IconZoomIn = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5 14 14M5 7h4M7 5v4" />
  </Svg>
);

export const IconZoomOut = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5 14 14M5 7h4" />
  </Svg>
);

export const IconSplit = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.5v13" />
    <rect x="1.5" y="4.5" width="4.5" height="7" rx="1" />
    <rect x="10" y="4.5" width="4.5" height="7" rx="1" />
  </Svg>
);

export const IconKeyboard = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="4" width="13" height="8.5" rx="1.5" />
    <path d="M4 6.8h.01M6.6 6.8h.01M9.2 6.8h.01M11.8 6.8h.01M5 10h6" />
  </Svg>
);
