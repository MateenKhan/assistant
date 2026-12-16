import { IconFinish } from '../../components/EditorIcons';
import { IconBanding, IconRadius } from '../../components/PanelIcons';
import type { StylePart, TextKitIcons } from './host-port';
import type { Section } from './SectionPicker';

export type TextSectionId = 'looks' | 'font' | 'colours' | 'style' | 'motion' | 'place';

export function textSections(icons: TextKitIcons): readonly Section<TextSectionId>[] {
  return [
    { id: 'looks', label: 'Titles', icon: icons.titleCard },
    { id: 'font', label: 'Font', icon: icons.editText },
    { id: 'style', label: 'Style', icon: icons.colour },
    { id: 'motion', label: 'Animate', icon: icons.effects },
    { id: 'place', label: 'Place', icon: icons.transform },
  ];
}

export function captionSections(icons: TextKitIcons): readonly Section<TextSectionId>[] {
  return [
    { id: 'looks', label: 'Caption styles', icon: icons.caption },
    { id: 'font', label: 'Font', icon: icons.editText },
    { id: 'colours', label: 'Colours', icon: icons.colour },
    { id: 'motion', label: 'Animate', icon: icons.effects },
    { id: 'place', label: 'Place', icon: icons.transform },
  ];
}

export function styleParts(icons: TextKitIcons): readonly Section<StylePart>[] {
  return [
    { id: 'letters', label: 'Letters', icon: icons.editText },
    { id: 'background', label: 'Background', icon: IconFinish },
    { id: 'border', label: 'Border', icon: IconRadius },
    { id: 'outline', label: 'Outline', icon: IconBanding },
    { id: 'effect', label: 'Effects', icon: icons.effects },
  ];
}

export const FIRST_SECTION: TextSectionId = 'looks';
export const FIRST_STYLE_PART: StylePart = 'letters';
