import { Svg, type IconProps } from '../host/icons';
import { IconMusic } from '../ui/CuttingRoomIcons';
import type { SoundFamily } from './sounds';

const IconVoice = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5.6" y="1.6" width="4.8" height="8" rx="2.4" />
    <path d="M3.2 7.6a4.8 4.8 0 0 0 9.6 0M8 12.4v2" />
  </Svg>
);

const IconRepair = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.4 1.8a3.2 3.2 0 0 0-3.6 4.2L2 10.8l2 2 4.8-4.8a3.2 3.2 0 0 0 4.2-3.6l-2 2-1.6-.4-.4-1.6z" />
  </Svg>
);

const IconCharacter = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6" />
    <path d="M5.2 6.4h.01M10.8 6.4h.01M5 9.6a3.4 3.4 0 0 0 6 0" />
  </Svg>
);

const IconSpace = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.6 14V6.4L8 2l6.4 4.4V14" />
    <path d="M5.2 14V9.6a2.8 2.8 0 0 1 5.6 0V14" />
  </Svg>
);

export const FAMILY_ICONS: Readonly<Record<SoundFamily, (props: IconProps) => JSX.Element>> = {
  music: IconMusic,
  voice: IconVoice,
  repair: IconRepair,
  character: IconCharacter,
  space: IconSpace,
};
