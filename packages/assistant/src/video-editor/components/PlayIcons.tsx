import { type IconProps, Svg } from './EditorIcons';

export const IconPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 3v10M11 3v10" />
  </Svg>
);

export const IconReplay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 8a5 5 0 1 0 1.5-3.6M3 2.5v2.5h2.5" />
  </Svg>
);
