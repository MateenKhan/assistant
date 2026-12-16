import { type IconProps, Svg } from '../host/icons';

export const IconDrums = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="8" cy="6" rx="5.6" ry="2.2" />
    <path d="M2.4 6v4.4c0 1.2 2.5 2.2 5.6 2.2s5.6-1 5.6-2.2V6M5.2 1.6 8 5M12.6 1.2 9.4 4.6" />
  </Svg>
);

export const IconPunch = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.6 10h2.2l1.2-2 1.4 5 2-11 2 9 1.2-1h2.8" />
  </Svg>
);
