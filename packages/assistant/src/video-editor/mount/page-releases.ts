import { releaseGestureWait } from '../cutting-room/stage/video-element';
import { closeLiveDrums } from '../cutting-room/drums/live-drums';
import { cancelFilmExport } from '../cutting-room/export/export-film';
import { closeSoundRoutes } from '../cutting-room/playback/sound-route';
import { stopProjectSync } from '../cutting-room/projects/use-projects';
import { closeSharedAudio } from '../packages/composer/audio-unlock';
import { releaseComposerEngine } from '../packages/composer/composer-engine';
import { clearTextHost } from '../packages/text/host-port';
import { freeMediaLinks } from './free-media-links';
import type { PageRelease } from './page-lifetime';

export const PAGE_RELEASES: readonly PageRelease[] = [
  cancelFilmExport,
  releaseComposerEngine,
  closeSharedAudio,
  closeLiveDrums,
  closeSoundRoutes,
  releaseGestureWait,
  stopProjectSync,
  clearTextHost,
  freeMediaLinks,
];
