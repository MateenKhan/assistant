import type { AnimateWorkspace } from '../animate-store';
import type { AnimateToolRow } from './animate-tool-row';

const SCENE_TOOL_IDS: ReadonlySet<string> = new Set([
  'path',
  'view',
  'events',
  'style-finish-swap',
  'speed',
  'keyframe',
  'camera',
  'format',
  'add',
  'projects',
]);

const FOOTAGE_TOOL_IDS: ReadonlySet<string> = new Set([
  'clip',
  'media-transform',
  'media-effects',
  'format',
  'caption',
  'overlays',
  'text-presets',
  'audio',
  'beats',
  'transitions',
  'colour',
  'equaliser',
  'noise',
  'loudness',
  'drums',
  'punch',
  'composer',
  'record',
  'add',
  'projects',
]);

export function filterToolsForWorkspace(
  rows: readonly AnimateToolRow[],
  workspace: AnimateWorkspace,
  hasScene: boolean,
): readonly AnimateToolRow[] {
  if (!hasScene) return rows;
  const allowed = workspace === 'scene' ? SCENE_TOOL_IDS : FOOTAGE_TOOL_IDS;
  const filtered = rows.filter((row) => allowed.has(row.id));
  return filtered.length > 0 ? filtered : rows;
}
