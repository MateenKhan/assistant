import type { ComponentType } from 'react';
import { SoundRowLane } from '../SoundRowLane';
import type { AnimateLane } from './animate-tool-row';
import { MEDIA_LANES } from './media-lanes';
import { PROJECT_LANES } from './project-lanes';
import { SOUND_LANES } from './sound-lanes';

export type TimelineLaneRow = {
  readonly lane: AnimateLane;
  readonly label: string;
  readonly Lane: ComponentType<{ pixelsPerSecond: number }>;
};

export const EXTRA_TIMELINE_LANES: readonly TimelineLaneRow[] = [
  ...MEDIA_LANES,
  { lane: 'audio', label: 'A1', Lane: SoundRowLane },
  ...SOUND_LANES,
  ...PROJECT_LANES,
];
