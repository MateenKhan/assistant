import { create } from 'zustand';
import { onSyncApplied, projectMedia, syncProjects, type SyncApplied } from '../cloud/project-sync';
import { usedTakeIds } from '../cloud/media-manifest';
import { setAwaited } from '../model/awaited-takes';
import { restoreEdit, useCutting } from '../model/edit-store';
import { restoredEdit } from '../model/restore';
import { EMPTY_EDIT, type Edit } from '../model/timeline';
import { PLATFORM_FORMAT_CONFIRMED } from '../storage/platform-format';
import { useTakes } from '../storage/takes';
import { dropUnsaved, newestKept, pageNotes, unsavedState } from '../storage/unsaved-state';
import { pause, seek } from '../ui/player';
import { newProjectId } from './device-projects';
import { copyName, EMPTY_INDEX, editForOpening, freshEdit, newProject, nextProjectName, withAdded, withFacts, withOpened, withoutProject, withRenamed, type ProjectFacts, type ProjectsIndex } from './project-record';
import { projectStore } from './projects-source';

type ProjectsState = { readonly loaded: boolean; readonly index: ProjectsIndex; readonly listOpen: boolean; readonly failure: string | null };

export const useProjects = create<ProjectsState>(() => ({ loaded: false, index: EMPTY_INDEX, listOpen: false, failure: null }));

const KEEP_FAILED = 'The project list could not be kept on this device.';

export function unsavedNoteKey(id: string): string {
  return `project-${id}`;
}

export function currentProjectId(): string | null {
  const { loaded, index } = useProjects.getState();
  return loaded ? index.currentId : null;
}

function failed(): void {
  useProjects.setState({ failure: KEEP_FAILED });
}

async function awaitMedia(id: string, edit: Edit): Promise<void> {
  const used = new Set(usedTakeIds(edit));
  const media = await projectMedia(id);
  setAwaited(media.filter((entry) => used.has(entry.takeId)).map((entry) => ({ id: entry.takeId, name: entry.name, kind: entry.kind, durationMs: entry.durationMs })));
}

async function syncApplied({ changed }: SyncApplied): Promise<void> {
  const fresh = await projectStore().list();
  const before = useProjects.getState().index.currentId;
  const currentId = before !== null && fresh.projects.some((meta) => meta.id === before) ? before : null;
  useProjects.setState({ index: { ...fresh, currentId: currentId ?? fresh.currentId } });
  if (currentId === null) {
    const next = fresh.projects[0]?.id;
    if (next) await openProject(next, useProjects.getState().listOpen);
    else await startNewProject(useProjects.getState().listOpen);
    return;
  }
  if (!changed.includes(currentId)) return;
  dropUnsaved(pageNotes(), unsavedNoteKey(currentId));
  await openProject(currentId, useProjects.getState().listOpen);
}

let syncing = false;

function startSync(): void {
  if (syncing || !PLATFORM_FORMAT_CONFIRMED) return;
  syncing = true;
  onSyncApplied(syncApplied);
  window.addEventListener('online', syncWhenOnline);
  void syncProjects();
}

function syncWhenOnline(): void {
  void syncProjects();
}

export function stopProjectSync(): void {
  if (!syncing) return;
  syncing = false;
  window.removeEventListener('online', syncWhenOnline);
}

function keptEditOf(id: string, saved: unknown): Edit {
  return restoredEdit(newestKept(unsavedState(pageNotes(), unsavedNoteKey(id)), saved)) ?? EMPTY_EDIT;
}

export async function startProjects(): Promise<Edit> {
  const store = projectStore();
  let index = await store.list();
  if (index.currentId === null) {
    const meta = newProject(newProjectId(), nextProjectName(index), EMPTY_EDIT, Date.now());
    await store.create(meta, EMPTY_EDIT);
    index = { ...withAdded(index, meta), currentId: meta.id };
  }
  const id = index.currentId ?? '';
  const at = Date.now();
  await store.patch(id, { openedAt: at });
  index = withOpened(index, id, at);
  const edit = editForOpening(keptEditOf(id, await store.get(id)), index, id);
  await awaitMedia(id, edit);
  useProjects.setState({ index, loaded: true });
  startSync();
  return edit;
}

export function showProjects(listOpen: boolean): void {
  useProjects.setState({ listOpen });
  if (listOpen && syncing) void syncProjects();
}

export async function openProject(id: string, stayOnList = false): Promise<void> {
  const store = projectStore();
  const saved = await store.get(id);
  const at = Date.now();
  await store.patch(id, { openedAt: at });
  const index = withOpened(useProjects.getState().index, id, at);
  const edit = editForOpening(keptEditOf(id, saved), index, id);
  await awaitMedia(id, edit);
  pause();
  useProjects.setState({ index, listOpen: stayOnList });
  restoreEdit(edit);
  useCutting.setState({ selected: null });
  seek(0);
}

export async function startNewProject(stayOnList = false): Promise<void> {
  const { index } = useProjects.getState();
  const edit = freshEdit(useTakes.getState().takes.map((take) => take.id));
  const meta = newProject(newProjectId(), nextProjectName(index), edit, Date.now());
  try {
    await projectStore().create(meta, edit);
  } catch {
    failed();
    return;
  }
  useProjects.setState((state) => ({ index: withAdded(state.index, meta) }));
  await openProject(meta.id, stayOnList);
}

export async function keepAsNewProject(name: string, edit: Edit): Promise<void> {
  const store = projectStore();
  const index = await store.list();
  const taken = index.projects.some((meta) => meta.name === name);
  const meta = newProject(newProjectId(), taken ? copyName(index, name) : name, edit, Date.now());
  await store.create(meta, edit);
  await store.patch(meta.id, { openedAt: meta.openedAt });
  useProjects.setState({ index: { ...withAdded(index, meta), currentId: meta.id }, loaded: true });
  startSync();
}

export function renameProject(id: string, name: string): void {
  useProjects.setState((state) => ({ index: withRenamed(state.index, id, name) }));
  projectStore().patch(id, { name }).catch(failed);
}

export async function duplicateProject(id: string): Promise<void> {
  const { index } = useProjects.getState();
  const original = index.projects.find((meta) => meta.id === id);
  if (!original) return;
  const store = projectStore();
  const edit = restoredEdit(await store.get(id)) ?? EMPTY_EDIT;
  const meta = { ...newProject(newProjectId(), copyName(index, original.name), edit, Date.now()), seen: original.seen };
  try {
    await store.create(meta, edit);
  } catch {
    failed();
    return;
  }
  useProjects.setState((state) => ({ index: withAdded(state.index, meta) }));
}

export async function deleteProject(id: string): Promise<void> {
  const before = useProjects.getState().index;
  try {
    await projectStore().remove(id);
  } catch {
    failed();
    return;
  }
  const index = withoutProject(before, id);
  if (before.currentId !== id) {
    useProjects.setState({ index });
    return;
  }
  useProjects.setState({ index: { ...index, currentId: null } });
  if (index.currentId !== null) await openProject(index.currentId, true);
  else await startNewProject(true);
}

export function noteFacts(id: string, facts: ProjectFacts): void {
  const { index } = useProjects.getState();
  const next = withFacts(index, id, facts);
  if (next !== index) useProjects.setState({ index: next });
}
