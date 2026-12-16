import { lazy } from 'react';
import { IconDocument } from '../../components/icons';
import { TOOL_HUE } from '../../packages/video-editor/tool-hues';
import type { AnimateToolRow } from './animate-tool-row';

export const PROJECTS_TOOL_ROW: AnimateToolRow = {
  id: 'projects',
  icon: IconDocument,
  tone: TOOL_HUE.edit,
  caption: 'Projects',
  label: 'Projects on this device and in your account',
  options: lazy(() => import('../project/projects-options')),
};
