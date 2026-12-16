import { restoredEdit } from '../model/restore';
import { keptStore, type KeptStore } from '../storage/take-store';
import { newestKept, pageNotes, unsavedState, type NoteStorage } from '../storage/unsaved-state';
import { migratedIndex, readProjectsIndex, withAdded, withFacts, withOpened, withoutProject, withRenamed, type ProjectsIndex } from './project-record';
import type { ProjectStore } from './project-store';

export const PROJECTS_KEY = 'projects';
export const LEGACY_EDIT_KEY = 'edit';

export type StateStore = Pick<KeptStore, 'state' | 'putState'>;

export function projectEditKey(id: string): string {
  return `project-edit:${id}`;
}

export function newProjectId(): string {
  return `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function deviceProjects(open: () => Promise<StateStore>, notes: () => NoteStorage | null, newId: () => string, now: () => number): ProjectStore {
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: (store: StateStore) => Promise<T>): Promise<T> => {
    const run = () => open().then(work);
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };
  const migrated = async (store: StateStore): Promise<ProjectsIndex> => {
    const legacy = restoredEdit(newestKept(unsavedState(notes(), LEGACY_EDIT_KEY), await store.state(LEGACY_EDIT_KEY)));
    const id = newId();
    const index = migratedIndex(legacy, id, now());
    if (legacy) await store.putState(projectEditKey(id), legacy);
    await store.putState(PROJECTS_KEY, index);
    return index;
  };
  const indexOf = async (store: StateStore): Promise<ProjectsIndex> => readProjectsIndex(await store.state(PROJECTS_KEY)) ?? migrated(store);
  const changed = (change: (index: ProjectsIndex) => ProjectsIndex, also?: (store: StateStore) => Promise<void>): Promise<void> =>
    inTurn(async (store) => {
      const index = await indexOf(store);
      if (also) await also(store);
      const next = change(index);
      if (next !== index) await store.putState(PROJECTS_KEY, next);
    });
  return {
    list: () => inTurn(indexOf),
    create: (meta, edit) => changed((index) => withAdded(index, meta), (store) => store.putState(projectEditKey(meta.id), edit)),
    get: (id) => inTurn((store) => store.state(projectEditKey(id))),
    update: (id, edit, facts) => changed((index) => withFacts(index, id, facts), (store) => store.putState(projectEditKey(id), edit)),
    patch: (id, change) =>
      changed((index) => {
        const renamed = change.name === undefined ? index : withRenamed(index, id, change.name);
        return change.openedAt === undefined ? renamed : withOpened(renamed, id, change.openedAt);
      }),
    remove: (id) => changed((index) => withoutProject(index, id), (store) => store.putState(projectEditKey(id), undefined)),
  };
}

export const DEVICE_PROJECTS: ProjectStore = deviceProjects(keptStore, pageNotes, newProjectId, Date.now);
