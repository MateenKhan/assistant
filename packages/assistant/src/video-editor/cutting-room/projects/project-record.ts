import { filmLengthMs } from '../model/track-items';
import { EMPTY_EDIT, hasTake, type Edit } from '../model/timeline';

export const PROJECTS_VERSION = 1;

export const PROJECT_NAME_MOST_LETTERS = 60;

export const PROJECT_NAME_WORD = 'Project';

export const COPY_WORD = 'copy';

export type ProjectFacts = { readonly lengthMs: number; readonly thumbTakeId: string | null; readonly seen: readonly string[] };

export type ProjectMeta = ProjectFacts & { readonly id: string; readonly name: string; readonly createdAt: number; readonly openedAt: number };

export type ProjectsIndex = { readonly version: number; readonly currentId: string | null; readonly projects: readonly ProjectMeta[] };

export const EMPTY_INDEX: ProjectsIndex = { version: PROJECTS_VERSION, currentId: null, projects: [] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function projectName(saved: unknown): string | null {
  if (typeof saved !== 'string') return null;
  const name = saved.trim().slice(0, PROJECT_NAME_MOST_LETTERS);
  return name === '' ? null : name;
}

function readMeta(saved: unknown): ProjectMeta | null {
  if (!isRecord(saved) || typeof saved.id !== 'string' || saved.id === '') return null;
  const name = projectName(saved.name);
  if (name === null || !finite(saved.createdAt) || !finite(saved.openedAt)) return null;
  const seen = Array.isArray(saved.seen) ? saved.seen.filter((id): id is string => typeof id === 'string') : [];
  return {
    id: saved.id,
    name,
    createdAt: saved.createdAt,
    openedAt: saved.openedAt,
    lengthMs: finite(saved.lengthMs) ? Math.max(0, saved.lengthMs) : 0,
    thumbTakeId: typeof saved.thumbTakeId === 'string' ? saved.thumbTakeId : null,
    seen,
  };
}

export function readProjectsIndex(saved: unknown): ProjectsIndex | null {
  if (!isRecord(saved) || saved.version !== PROJECTS_VERSION || !Array.isArray(saved.projects)) return null;
  const used = new Set<string>();
  const projects = saved.projects.flatMap((each) => {
    const meta = readMeta(each);
    if (!meta || used.has(meta.id)) return [];
    used.add(meta.id);
    return [meta];
  });
  const currentId = typeof saved.currentId === 'string' && used.has(saved.currentId) ? saved.currentId : (projects[0]?.id ?? null);
  return { version: PROJECTS_VERSION, currentId, projects };
}

function firstPictureTake(edit: Edit): string | null {
  for (const clip of edit.clips) if (hasTake(clip)) return clip.takeId;
  for (const track of edit.videoLayers) for (const item of track.items) if (hasTake(item)) return item.takeId;
  return null;
}

export function projectFacts(edit: Edit): ProjectFacts {
  return { lengthMs: filmLengthMs(edit), thumbTakeId: firstPictureTake(edit), seen: edit.seen };
}

function sameFacts(a: ProjectFacts, b: ProjectFacts): boolean {
  return a.lengthMs === b.lengthMs && a.thumbTakeId === b.thumbTakeId && a.seen.length === b.seen.length && a.seen.every((id, index) => b.seen[index] === id);
}

function changedProject(index: ProjectsIndex, id: string, change: (meta: ProjectMeta) => ProjectMeta): ProjectsIndex {
  let changed = false;
  const projects = index.projects.map((meta) => {
    if (meta.id !== id) return meta;
    const next = change(meta);
    if (next !== meta) changed = true;
    return next;
  });
  return changed ? { ...index, projects } : index;
}

export function withFacts(index: ProjectsIndex, id: string, facts: ProjectFacts): ProjectsIndex {
  return changedProject(index, id, (meta) => (sameFacts(meta, facts) ? meta : { ...meta, ...facts }));
}

export function withOpened(index: ProjectsIndex, id: string, at: number): ProjectsIndex {
  if (!index.projects.some((meta) => meta.id === id)) return index;
  return { ...changedProject(index, id, (meta) => ({ ...meta, openedAt: at })), currentId: id };
}

export function withRenamed(index: ProjectsIndex, id: string, typed: string): ProjectsIndex {
  const name = projectName(typed);
  return name === null ? index : changedProject(index, id, (meta) => (meta.name === name ? meta : { ...meta, name }));
}

export function withAdded(index: ProjectsIndex, meta: ProjectMeta): ProjectsIndex {
  return { ...index, projects: [...index.projects.filter((each) => each.id !== meta.id), meta] };
}

export function withoutProject(index: ProjectsIndex, id: string): ProjectsIndex {
  const projects = index.projects.filter((meta) => meta.id !== id);
  if (projects.length === index.projects.length) return index;
  const currentId = index.currentId === id ? (newestFirst(projects)[0]?.id ?? null) : index.currentId;
  return { ...index, projects, currentId };
}

export function newestFirst(projects: readonly ProjectMeta[]): ProjectMeta[] {
  return [...projects].sort((a, b) => b.openedAt - a.openedAt || b.createdAt - a.createdAt);
}

export function nextProjectName(index: ProjectsIndex): string {
  const names = new Set(index.projects.map((meta) => meta.name));
  let number = index.projects.length + 1;
  while (names.has(`${PROJECT_NAME_WORD} ${number}`)) number += 1;
  return `${PROJECT_NAME_WORD} ${number}`;
}

export function copyName(index: ProjectsIndex, name: string): string {
  const names = new Set(index.projects.map((meta) => meta.name));
  const base = `${name} ${COPY_WORD}`.slice(0, PROJECT_NAME_MOST_LETTERS);
  let candidate = base;
  let number = 2;
  while (names.has(candidate)) {
    candidate = `${base} ${number}`;
    number += 1;
  }
  return candidate;
}

export function newProject(id: string, name: string, edit: Edit, at: number): ProjectMeta {
  return { id, name, createdAt: at, openedAt: at, ...projectFacts(edit) };
}

export function freshEdit(takeIds: readonly string[]): Edit {
  return { ...EMPTY_EDIT, seen: [...takeIds] };
}

export function claimedElsewhere(index: ProjectsIndex, id: string): Set<string> {
  const claimed = new Set<string>();
  for (const meta of index.projects) if (meta.id !== id) for (const takeId of meta.seen) claimed.add(takeId);
  return claimed;
}

export function editForOpening(edit: Edit, index: ProjectsIndex, id: string): Edit {
  const own = new Set(edit.seen);
  const extra = [...claimedElsewhere(index, id)].filter((takeId) => !own.has(takeId));
  return extra.length === 0 ? edit : { ...edit, seen: [...edit.seen, ...extra] };
}

export function migratedIndex(legacy: Edit | null, id: string, at: number): ProjectsIndex {
  if (!legacy) return EMPTY_INDEX;
  return { version: PROJECTS_VERSION, currentId: id, projects: [newProject(id, `${PROJECT_NAME_WORD} 1`, legacy, at)] };
}
