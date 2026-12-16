import { type IconProps, Svg } from '../../components/EditorIcons';

export const IconWatchFaster = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M2 4l5.5 4L2 12zM8.5 4l5.5 4-5.5 4z" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconWatchSlower = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M14 4L8.5 8l5.5 4zM7.5 4L2 8l5.5 4z" fill="currentColor" stroke="none" />
  </Svg>
);
