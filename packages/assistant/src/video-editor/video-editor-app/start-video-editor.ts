import { patchAnimate } from '../animate/animate-store';
import { installComposerHost } from '../animate/composer-host';
import { installEditorParts } from '../animate/editor-parts';
import '../animate/text-host';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { installEditorHost } from '../cutting-room/host/current';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { followFilmLength } from './film-length';
import { installVideoTimeline } from './timeline-host';
import { installVideoSurface } from './video-surface';

export function startVideoEditor(host: VideoEditorHost = STANDALONE_HOST): void {
  installEditorHost(host);
  installComposerHost();
  installVideoTimeline();
  installVideoSurface();
  installEditorParts();
  void import('./video-share-host').then((share) => share.installVideoShareHost());
  followFilmLength();
  patchAnimate({ open: true, ready: true, playing: false, playMs: 0 });
}
