import type { ComponentType } from 'react';
import { IconBooms, type IconProps, Svg } from '../../components/EditorIcons';

export const IconDrum = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="8" cy="7" rx="5.5" ry="2.2" />
    <path d="M2.5 7v4.5c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2V7" />
    <path d="M3.5 1.5 6 4.3M12.5 1.5 10 4.3" />
  </Svg>
);

export const IconBass = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.5 5.5l3-3M12 1.5 14.5 4" />
    <path d="M10.5 5.5c-1-1-3-.6-3.8.6-.5.7-1.6.5-2.6 1.4-1.6 1.5-1.4 4 .1 5.4 1.4 1.5 3.9 1.7 5.4.1.9-1 .7-2.1 1.4-2.6 1.2-.8 1.6-2.8.6-3.8Z" />
    <path d="M6 10l1 1" />
  </Svg>
);

export const IconPiano = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3" width="13" height="10" rx="1" />
    <path d="M5 8.5V13M8 8.5V13M11 8.5V13" />
    <path d="M4.25 3h1.5v5.5h-1.5ZM7.25 3h1.5v5.5h-1.5ZM10.25 3h1.5v5.5h-1.5Z" />
  </Svg>
);

export const IconGuitar = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9.5 6.5l4-4M12.5 1.5l2 2" />
    <path d="M9.5 6.5c-.8-.8-2.2-.5-2.7.4-.3.6-1 .7-1.8.9C3 8.4 2.2 10.5 3.6 12.2c1.4 1.6 3.7 1.1 4.6-.4.4-.8.4-1.6 1-1.9.9-.6 1.1-2.6.3-3.4Z" />
    <circle cx="6.5" cy="9.5" r="0.75" />
  </Svg>
);

export const IconSynth = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3.5" width="13" height="9" rx="1.2" />
    <path d="M3.5 6.5h4" />
    <circle cx="11.5" cy="6.5" r="1" />
    <path d="M3.5 10.5 5 9l1.5 1.5L8 9l1.5 1.5L11 9l1.5 1.5" />
  </Svg>
);

export const IconStrings = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.5v3" />
    <path d="M8 4.5c-2 0-3 1.2-2.6 2.6.2.8-.9 1.2-.9 2.4 0 2 1.6 3.5 3.5 3.5s3.5-1.5 3.5-3.5c0-1.2-1.1-1.6-.9-2.4C11 5.7 10 4.5 8 4.5Z" />
    <path d="M8 6.5v2.5M6.5 10.5h3" />
  </Svg>
);

export const IconShaker = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="6" cy="6" rx="3.5" ry="4" transform="rotate(-30 6 6)" />
    <path d="M8.3 9.3l4.2 4.2" />
    <path d="M12 2.5l1.2-.8M13.5 5l1.3-.2" />
  </Svg>
);

export const IconMySounds = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="1.5" width="6" height="8" rx="3" />
    <path d="M1.5 7.5a4.5 4.5 0 0 0 9 0M6 12v2.5" />
    <path d="M11.5 11.5h3M13 10v3" />
  </Svg>
);

export const IconPencil = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.5 2.5l3 3L6 13H3v-3Z" />
    <path d="M9 4l3 3" />
  </Svg>
);

export const IconSolo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 10.5V8a5.5 5.5 0 0 1 11 0v2.5" />
    <rect x="2.5" y="9.5" width="2.5" height="4.5" rx="1" />
    <rect x="11" y="9.5" width="2.5" height="4.5" rx="1" />
  </Svg>
);

export const IconTapTempo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 4.5a4 4 0 0 1 7 0" />
    <path d="M6.5 14V6.5a1.5 1.5 0 0 1 3 0V10l2.7.6a1.5 1.5 0 0 1 1.1 1.8L13 14" />
  </Svg>
);

export const IconUpload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 10V2M4.5 5.5 8 2l3.5 3.5M2.5 11v2A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </Svg>
);

export const IconSnapGrid = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 3v10M6 3v3M6 10v3M10 3v10M14 3v10" />
    <circle cx="6" cy="8" r="2" />
  </Svg>
);

export const IconMetronome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 2h5L13 14H3Z" />
    <path d="M8 11.5 10 5M3.5 11.5h9" />
  </Svg>
);

export const IconCountIn = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.5" />
    <path d="M6 4.8h4L7.6 7.7c1.5 0 2.4.9 2.4 2 0 1.2-1 2-2.2 2-.9 0-1.6-.4-2-1" />
  </Svg>
);

export const IconOpenFile = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 10V2M4.5 5.5 8 2l3.5 3.5M2.5 11v2A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </Svg>
);

export const IconMinorKey = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 12.5v-9L8 8.5l4.5-5v9" />
  </Svg>
);

export const IconAllNotes = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 3.5h12M2 6.5h12M2 9.5h12M2 12.5h12" />
    <circle cx="5" cy="3.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="8" cy="6.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="11" cy="9.5" r="1" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconChords = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="3.5" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="8" cy="12.5" r="1.6" fill="currentColor" stroke="none" />
    <path d="M8 3.5v9" />
  </Svg>
);

export const IconLabels = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 3h5.5l5.5 5.5-4.5 4.5L3.5 7.5z" />
    <circle cx="5.6" cy="5.6" r="0.9" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconFavourite = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 1.9l1.53 4.4 4.65.09-3.71 2.81 1.35 4.46L8 11l-3.82 2.66 1.35-4.46-3.71-2.81 4.65-.09Z" />
  </Svg>
);

export const IconTutorial = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1 6 8 3l7 3-7 3Z" />
    <path d="M4 7.5v3.2c0 .9 1.8 1.8 4 1.8s4-.9 4-1.8V7.5M15 6v4" />
  </Svg>
);

export const IconCrown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 5l3 3.5L8 3l3 5.5L14 5l-1.2 7H3.2Z" />
    <path d="M3.2 14h9.6" />
  </Svg>
);

export const IconThumbsUp = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.5 7h2.5v7H1.5Z" />
    <path d="M4 7.5 7 2c1.2 0 1.8.8 1.6 2L8.2 6.5h4.4a1.5 1.5 0 0 1 1.5 1.8l-1 4.5a1.5 1.5 0 0 1-1.5 1.2H4" />
  </Svg>
);

export const IconFaceNeutral = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.5" />
    <circle cx="5.8" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="10.2" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    <path d="M5.5 10.5h5" />
  </Svg>
);

export const IconFaceSad = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.5" />
    <circle cx="5.8" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="10.2" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    <path d="M5.3 11.5c1.4-1.6 4-1.6 5.4 0" />
  </Svg>
);

const ICON_OF: ReadonlyMap<string, ComponentType<IconProps>> = new Map([
  ['favourites', IconFavourite],
  ['drums', IconDrum],
  ['bass', IconBass],
  ['piano', IconPiano],
  ['guitar', IconGuitar],
  ['synth', IconSynth],
  ['strings', IconStrings],
  ['percussion', IconShaker],
  ['booms', IconBooms],
]);

export function instrumentIcon(id: string): ComponentType<IconProps> {
  return ICON_OF.get(id) ?? IconMySounds;
}

export const IconRecord = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.5" />
    <circle cx="8" cy="8" r="3" fill="currentColor" stroke="none" />
  </Svg>
);

const countIcon = (digit: number) => (p: IconProps) => (
  <Svg {...p}>
    <text x="8" y="8" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="700" fill="currentColor" stroke="none">
      {digit}
    </text>
  </Svg>
);

export const RECORD_COUNT_ICONS: readonly ((p: IconProps) => JSX.Element)[] = [IconRecord, countIcon(1), countIcon(2), countIcon(3)];

export const IconMuted = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 6h2.5L8 3v10l-3.5-3H2Z" />
    <path d="M10.5 6l4 4M14.5 6l-4 4" />
  </Svg>
);

export const IconRemoveClip = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.5" y="3" width="13" height="10" rx="1.2" />
    <path d="M5.5 8h5" />
  </Svg>
);
