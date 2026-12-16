import { lazy } from 'react';
import { IconMusicMaker } from '../../components/EditorIcons';
import { loadComposerOptions } from '../../packages/composer';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import type { AnimateToolRow } from './animate-tool-row';

export const COMPOSER_TOOL_ROWS: readonly AnimateToolRow[] = [
  {
    id: 'composer',
    icon: IconMusicMaker,
    tone: TOOL_HUE.composer,
    caption: 'Compose',
    label: 'Compose music on pads: drums, bass, piano, guitar, synth, strings, claps',
    options: lazy(loadComposerOptions),
    gate: 'film-music-maker',
  },
];
