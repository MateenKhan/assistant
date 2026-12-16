import { lazy } from 'react';
import { IconAdd, IconFrameRate } from '../../components/icons';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import { IconEffects, IconTransform } from '../legacy/cutting-room/tools/tool-icons';
import { IconFilmStrip } from '../legacy/cutting-room/ui/icons';
import { placeBinItem } from '../media/add-media';
import { useAnimateMedia } from '../media/media-store';
import { MEDIA_TOOL_ID } from '../media/media-tool-id';
import type { AnimateDraggable, AnimateToolRow } from './animate-tool-row';

const MS_PER_SECOND = 1000;

function mediaDraggables(): readonly AnimateDraggable[] {
  return useAnimateMedia.getState().bin.map((item) => ({
    id: `media-${item.id}`,
    name: item.name,
    lane: 'video',
    seconds: item.durationMs / MS_PER_SECOND,
    icon: IconFilmStrip,
    placeAt: (seconds: number) => placeBinItem(item, seconds),
  }));
}

export const MEDIA_TOOL_ROWS: readonly AnimateToolRow[] = [
  {
    id: MEDIA_TOOL_ID,
    icon: IconAdd,
    tone: TOOL_HUE.media,
    caption: 'Media',
    label: 'Add a video or photo from this device, or a shot of the app',
    options: lazy(() => import('../media/media-add-options')),
    draggables: mediaDraggables,
  },
  {
    id: 'clip',
    icon: IconFilmStrip,
    tone: TOOL_HUE.media,
    caption: 'Clip',
    label: 'The selected video clip: split, reverse, speed, sound, fades, delete',
    options: lazy(() => import('../media/media-clip-options')),
  },
  {
    id: 'media-transform',
    icon: IconTransform,
    tone: TOOL_HUE.media,
    caption: 'Transform',
    label: 'Size, position and turn of the selected clip, with keyframes and framing',
    options: lazy(() => import('../media/media-transform-options')),
  },
  {
    id: 'media-effects',
    icon: IconEffects,
    tone: TOOL_HUE.effects,
    caption: 'Effects',
    label: 'Black and white, sepia and vignette on the selected clip',
    options: lazy(() => import('../media/media-effects-options')),
  },
  {
    id: 'format',
    icon: IconFrameRate,
    tone: TOOL_HUE.media,
    caption: 'Format',
    label: 'Shape of the film for each platform, with its safe area',
    options: lazy(() => import('../media/media-format-options')),
  },
];
