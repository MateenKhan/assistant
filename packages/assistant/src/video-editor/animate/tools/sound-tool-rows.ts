import { lazy } from 'react';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import { IconDrums, IconPunch } from '../legacy/cutting-room/drums/drum-icons';
import { IconEqualiser } from '../legacy/cutting-room/tools/tool-icons';
import { IconSound } from '../legacy/cutting-room/ui/icons';
import { IconNoise } from '../sound/sound-icons';
import type { AnimateToolRow } from './animate-tool-row';

export const SOUND_TOOL_ROWS: readonly AnimateToolRow[] = [
  {
    id: 'equaliser',
    icon: IconEqualiser,
    tone: TOOL_HUE.audio,
    caption: 'Equaliser',
    label: 'Equaliser: shape the bass to treble of the picked sound, or pick a ready-made sound',
    options: lazy(() => import('../sound/EqualiserOptions')),
  },
  {
    id: 'noise',
    icon: IconNoise,
    tone: TOOL_HUE.audio,
    caption: 'Noise',
    label: 'Noise: cut hiss and hum from the picked sound',
    options: lazy(() => import('../sound/NoiseOptions')),
  },
  {
    id: 'loudness',
    icon: IconSound,
    tone: TOOL_HUE.audio,
    caption: 'Loudness',
    label: 'Even loudness across the film, and remove silences from the picked sound',
    options: lazy(() => import('../sound/CleanOptions')),
  },
  {
    id: 'drums',
    icon: IconDrums,
    tone: TOOL_HUE.audio,
    caption: 'Drums',
    label: 'Drums: lay a drum sound and pattern on the beats of the picked sound',
    options: lazy(() => import('../sound/DrumsOptions')),
  },
  {
    id: 'punch',
    icon: IconPunch,
    tone: TOOL_HUE.audio,
    caption: 'Punch',
    label: 'Punch: lift the picked sound on each beat and soften it between beats',
    options: lazy(() => import('../sound/PunchOptions')),
  },
];
