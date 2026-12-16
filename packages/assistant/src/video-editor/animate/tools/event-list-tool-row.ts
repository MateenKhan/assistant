import { type ComponentType, lazy } from 'react';
import { IconEventList } from '../../event-list/EventListIcons';
import { loadFilmEventsOptions, textHost } from '../../packages/text';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import type { AnimateToolRow } from './animate-tool-row';

export const EVENT_LIST_TOOL_ID = 'event-list';

export const EVENT_LIST_TOOL_ROW: AnimateToolRow = {
  id: EVENT_LIST_TOOL_ID,
  icon: IconEventList,
  tone: TOOL_HUE.events,
  caption: 'Events',
  label: 'Event list: every event on the film in time order, with repeats and templates',
  options: lazy<ComponentType>(() => textHost().prepare().then(loadFilmEventsOptions)),
  gate: 'film-event-list',
};
