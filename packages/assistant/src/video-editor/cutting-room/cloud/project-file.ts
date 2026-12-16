import { restoredEdit } from '../model/restore';
import type { Edit } from '../model/timeline';
import { projectFacts, projectName, PROJECT_NAME_WORD, type ProjectMeta } from '../projects/project-record';
import { readMedia, type MediaEntry } from './media-manifest';

export const PROJECT_FILE_VERSION = 1;

export type ProjectFile = { readonly fileVersion: number; readonly projectId: string; readonly name: string; readonly createdAt: number; readonly media: readonly MediaEntry[]; readonly edit: Edit };

export type OpenedProjectFile = { readonly meta: ProjectMeta; readonly media: readonly MediaEntry[]; readonly edit: Edit };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function projectFile(meta: ProjectMeta, edit: Edit, media: readonly MediaEntry[]): ProjectFile {
  return { fileVersion: PROJECT_FILE_VERSION, projectId: meta.id, name: meta.name, createdAt: meta.createdAt, media, edit };
}

export function readProjectFile(saved: unknown, localId: string, openedAt: number): OpenedProjectFile | null {
  if (!isRecord(saved) || saved.fileVersion !== PROJECT_FILE_VERSION) return null;
  const edit = restoredEdit(saved.edit);
  if (!edit) return null;
  const name = projectName(saved.name) ?? PROJECT_NAME_WORD;
  const createdAt = typeof saved.createdAt === 'number' && Number.isFinite(saved.createdAt) ? saved.createdAt : openedAt;
  return { meta: { id: localId, name, createdAt, openedAt, ...projectFacts(edit) }, media: readMedia(saved.media), edit };
}

export function projectIdOf(saved: unknown): string | null {
  return isRecord(saved) && typeof saved.projectId === 'string' && saved.projectId !== '' ? saved.projectId : null;
}
