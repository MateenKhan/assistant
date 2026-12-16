import type { ComponentType } from 'react';
import { IconBooms, type IconProps, Svg } from '../../components/EditorIcons';
import { IconDrum, IconShaker, IconStrings, instrumentIcon } from './InstrumentIcons';

const IconToneHole = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.8" />
    <circle cx="8" cy="8" r="2.2" />
  </Svg>
);

const IconToneBolt = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 1.5L3.5 9h4l-1 5.5L12.5 7h-4z" />
  </Svg>
);

const IconToneDrive = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 8l2-5 2.5 10 2.5-10 2.5 10 2-5h1.5" />
  </Svg>
);

const IconToneWarm = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 8c1.5-6 3.5-6 6.5 0s5 6 6.5 0" />
  </Svg>
);

const IconToneBright = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 11l4-7v7l4-7v7l4-7v7" />
  </Svg>
);

const IconToneSquare = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 11V5H5v6h3.5V5H12v6h2.5" />
  </Svg>
);

const IconTonePluck = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 13V3M6 13V6M9.5 13V8.5M13 13v-2.5" />
  </Svg>
);

const IconToneBow = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 13.5l11-11M4 10l2 2" />
    <path d="M5.5 4.5c3 0 6 3 6 6" />
  </Svg>
);

const IconToneTape = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3.5" width="13" height="9" rx="1.2" />
    <circle cx="5.5" cy="8" r="1.4" />
    <circle cx="10.5" cy="8" r="1.4" />
    <path d="M5.5 9.4h5" />
  </Svg>
);

const IconTonePipes = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 13V4.5M6.5 13V2.5M9.5 13V2.5M12.5 13V4.5M2 13h12" />
  </Svg>
);

const IconToneGrand = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 13V4.5C2 3.5 2.8 3 4 3h3.5C10 3 9.5 6.5 12 6.5c1.3 0 2 .8 2 2V13" />
    <path d="M2 10h12" />
  </Svg>
);

const IconToneToy = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2l1.7 3.9 4.3.4-3.2 2.8.9 4.2L8 11.1l-3.7 2.2.9-4.2L2 6.3l4.3-.4z" />
  </Svg>
);

const IconClap = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 13l4-7 2 1.2-4 7zM13 13L9 6 7 7.2" />
    <path d="M8 1.5v1.8M4.5 2.5l.9 1.5M11.5 2.5l-.9 1.5" />
  </Svg>
);

const IconTambourine = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.5" />
    <circle cx="8" cy="2.5" r="1" />
    <circle cx="13.5" cy="8" r="1" />
    <circle cx="8" cy="13.5" r="1" />
    <circle cx="2.5" cy="8" r="1" />
  </Svg>
);

const ICON_OF_TYPE: ReadonlyMap<string, ComponentType<IconProps>> = new Map([
  ['drums:acoustic', IconDrum],
  ['drums:electronic', IconToneSquare],
  ['drums:lofi', IconToneTape],
  ['drums:trap', IconToneDrive],
  ['bass:finger', IconToneWarm],
  ['bass:picked', IconToneBright],
  ['bass:synth', IconToneSquare],
  ['bass:upright', IconToneHole],
  ['piano:grand', IconToneGrand],
  ['piano:electric', IconToneBolt],
  ['piano:organ', IconTonePipes],
  ['piano:toy', IconToneToy],
  ['guitar:acoustic', IconToneHole],
  ['guitar:clean', IconToneBolt],
  ['guitar:distorted', IconToneDrive],
  ['guitar:nylon', IconToneWarm],
  ['synth:lead', IconToneBright],
  ['synth:pad', IconToneWarm],
  ['synth:pluck', IconTonePluck],
  ['synth:retro', IconToneSquare],
  ['strings:ensemble', IconStrings],
  ['strings:pizzicato', IconTonePluck],
  ['strings:cello', IconToneBow],
  ['percussion:claps', IconClap],
  ['percussion:shakers', IconShaker],
  ['percussion:tambourine', IconTambourine],
  ['booms:trailer', IconBooms],
  ['booms:808', IconToneSquare],
  ['booms:ambient', IconToneWarm],
  ['booms:horror', IconToneDrive],
]);

export function typeIcon(instrument: string, type: string): ComponentType<IconProps> {
  return ICON_OF_TYPE.get(`${instrument}:${type}`) ?? instrumentIcon(instrument);
}
