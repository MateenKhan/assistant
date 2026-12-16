import type { AnimateToolRow } from '../animate/tools/animate-tool-row';
import { AUDIO_TOOL_ROWS } from '../animate/tools/audio-tool-rows';
import { COMPOSER_TOOL_ROWS } from '../animate/tools/composer-tool-rows';
import { EVENT_LIST_TOOL_ROW } from '../animate/tools/event-list-tool-row';
import { MEDIA_TOOL_ROWS } from '../animate/tools/media-tool-rows';
import { PROJECTS_TOOL_ROW } from '../animate/tools/projects-tool-row';
import { SOUND_TOOL_ROWS } from '../animate/tools/sound-tool-rows';
import { TEXT_TOOL_ROWS } from '../animate/tools/text-tool-rows';

export const VIDEO_TOOL_ROWS: readonly AnimateToolRow[] = [
  ...MEDIA_TOOL_ROWS,
  ...TEXT_TOOL_ROWS,
  EVENT_LIST_TOOL_ROW,
  ...AUDIO_TOOL_ROWS,
  ...SOUND_TOOL_ROWS,
  ...COMPOSER_TOOL_ROWS,
  PROJECTS_TOOL_ROW,
];
