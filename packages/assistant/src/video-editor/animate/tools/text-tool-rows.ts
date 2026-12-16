import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import { installAnimateTextHost } from '../text-host';
import { type ComponentType, lazy } from 'react';
import {
  addEventAt,
  addOverlayAt,
  loadCaptionOptions,
  loadOverlayOptions,
  loadPresetsOptions,
  textHost,
} from '../../packages/text';
import { EDITOR_EVENT_KINDS } from '../../cutting-room/event-kinds/EditorEventKinds';
import { IconObjects, IconPresets } from '../../cutting-room/host/icons';
import { OVERLAY_ROWS } from '../../cutting-room/overlays/overlay-rows';
import { IconCaption } from '../../cutting-room/tools/ToolIcons';
import type { AnimateDraggable, AnimateToolRow } from './animate-tool-row';

installAnimateTextHost();

const TEXT_SECONDS = 3;

function overlayDraggables(): readonly AnimateDraggable[] {
  return OVERLAY_ROWS.map((row) => ({
    id: `overlay-${row.id}`,
    name: row.name,
    lane: 'overlay',
    seconds: TEXT_SECONDS,
    icon: IconObjects,
    placeAt: (seconds: number) => addOverlayAt(row, seconds),
  }));
}

const EVENT_WORDS: Readonly<Record<string, string>> = {
  text: 'Text event',
  look: 'Look switch',
  overlay: 'Overlay event',
  flash: 'Flash',
};

export function eventDraggables(): readonly AnimateDraggable[] {
  return EDITOR_EVENT_KINDS.map((kind) => ({
    id: `event-${kind.id}`,
    name: EVENT_WORDS[kind.id] ?? kind.label,
    lane: 'events',
    seconds: TEXT_SECONDS,
    icon: kind.icon,
    placeAt: (seconds: number) => addEventAt(kind, seconds),
  }));
}

export const TEXT_TOOL_ROWS: readonly AnimateToolRow[] = [
  {
    id: 'caption',
    icon: IconCaption,
    tone: TOOL_HUE.text,
    caption: 'Caption',
    label: 'Caption: words that light up one by one, in a caption style',
    options: lazy<ComponentType>(() => textHost().prepare().then(loadCaptionOptions)),
  },
  {
    id: 'overlays',
    icon: IconObjects,
    tone: TOOL_HUE.text,
    caption: 'Overlays',
    label: 'Overlays: an animated arrow, circle, price tag, size label and more at the play line',
    options: lazy<ComponentType>(() => textHost().prepare().then(loadOverlayOptions)),
    draggables: overlayDraggables,
  },
  {
    id: 'text-presets',
    icon: IconPresets,
    tone: TOOL_HUE.text,
    caption: 'Presets',
    label: 'Presets: your saved film templates, text styles and animations',
    options: lazy<ComponentType>(() =>
      Promise.all([textHost().prepare().then(loadPresetsOptions), import('./PresetsWithFilmTemplates')]).then(([presets, film]) => ({
        default: film.withFilmTemplates(presets.default),
      })),
    ),
  },
];
