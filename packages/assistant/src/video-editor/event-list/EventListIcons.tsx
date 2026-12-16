import { Svg, type IconProps } from '../components/EditorIcons';

export const IconEventList = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 3.5h2M2 8h2M2 12.5h2" />
    <path d="M6 3.5h8M6 8h8M6 12.5h8" />
  </Svg>
);

export const IconSortByTime = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 2.5v11M2 11.5l2 2 2-2" />
    <path d="M8 4h6M8 8h4.5M8 12h3" />
  </Svg>
);

export const IconFrameBack = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12.5 3v10" />
    <path d="M9.5 3.5 4 8l5.5 4.5z" />
  </Svg>
);

export const IconFrameForward = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 3v10" />
    <path d="M6.5 3.5 12 8l-5.5 4.5z" />
  </Svg>
);

export const IconSnapBeat = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2v12" strokeDasharray="1.6 1.6" />
    <circle cx="8" cy="8" r="2.6" />
    <path d="M2 8h2.6M11.4 8H14" />
  </Svg>
);

export const IconRepeatNone = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 8h11" />
    <circle cx="5" cy="8" r="1.6" />
  </Svg>
);

export const IconRepeatEvery = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 6.5a5 5 0 0 1 9-1.5M13 9.5a5 5 0 0 1-9 1.5" />
    <path d="M12 2.5V5H9.5M4 13.5V11h2.5" />
  </Svg>
);

export const IconRepeatBeat = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 12.5V3.5l6-1.5v9" />
    <circle cx="4.5" cy="12.5" r="1.5" />
    <circle cx="10.5" cy="11" r="1.5" />
  </Svg>
);

export const IconSaveTemplate = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 2.5h8l2 2v9H3z" />
    <path d="M5.5 2.5v3h4v-3M5.5 13.5v-4h5v4" />
  </Svg>
);

export const IconApplyHere = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.8v12.4" />
    <path d="M5.5 1.8h5" />
    <path d="M10 8h4M12 6l2 2-2 2" />
  </Svg>
);

export const IconApplyStart = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 2v12" />
    <path d="M5 8h8M11 6l2 2-2 2" />
  </Svg>
);
