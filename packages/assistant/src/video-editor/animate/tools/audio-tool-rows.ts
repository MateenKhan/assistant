import { lazy } from 'react';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import { IconBeats, IconColour } from '../../cutting-room/tools/ToolIcons';
import { IconFilmStrip, IconMusic } from '../../cutting-room/ui/CuttingRoomIcons';
import { placeSound, useAnimateAudio } from '../rows/audio-store';
import type { AnimateDraggable, AnimateToolRow } from './animate-tool-row';

const MS_PER_SECOND = 1000;

function soundDraggables(): readonly AnimateDraggable[] {
  return useAnimateAudio.getState().sounds.map((sound) => ({
    id: `sound-${sound.fileId}`,
    name: sound.name,
    lane: 'audio',
    seconds: sound.durationMs / MS_PER_SECOND,
    icon: IconMusic,
    placeAt: (seconds: number) => void placeSound(sound, seconds * MS_PER_SECOND),
  }));
}

export const AUDIO_TOOL_ROWS: readonly AnimateToolRow[] = [
  {
    id: 'audio',
    icon: IconMusic,
    tone: TOOL_HUE.audio,
    caption: 'Audio',
    label: 'Add music or sound, set its volume and fades',
    options: lazy(() => import('../rows/AudioOptions')),
    draggables: soundDraggables,
  },
  {
    id: 'beats',
    icon: IconBeats,
    tone: TOOL_HUE.audio,
    caption: 'Beats',
    label: 'Mark the beats of the music and snap cuts to them',
    options: lazy(() => import('../rows/BeatsOptions')),
  },
  {
    id: 'transitions',
    icon: IconFilmStrip,
    tone: TOOL_HUE.effects,
    caption: 'Transitions',
    label: 'Blend one clip into the next',
    options: lazy(() => import('../rows/TransitionsOptions')),
  },
  {
    id: 'colour',
    icon: IconColour,
    tone: TOOL_HUE.effects,
    caption: 'Colour',
    label: 'Brightness, contrast, saturation and warmth of the whole film',
    options: lazy(() => import('../rows/ColourOptions')),
  },
];
