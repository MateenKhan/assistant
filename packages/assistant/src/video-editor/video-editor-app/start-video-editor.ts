import { patchAnimate } from '../animate/animate-store';
import { installComposerHost } from '../animate/composer-host';
import { installEditorParts } from '../animate/editor-parts';
import '../animate/text-host';
import { useSessionStore } from '../account/session-store';
import { installEditorHost } from '../cutting-room/host/current';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { followFilmLength } from './film-length';
import { installVideoTimeline } from './timeline-host';
import { installVideoSurface } from './video-surface';

export function startVideoEditor(): void {
  installEditorHost(STANDALONE_HOST);
  installComposerHost();
  installVideoTimeline();
  installVideoSurface();
  installEditorParts();
  void import('./video-share-host').then((share) => share.installVideoShareHost());
  useSessionStore.getState().start();
  followFilmLength();
  patchAnimate({ open: true, ready: true, playing: false, playMs: 0 });
}
