import { create } from 'zustand';
import { usedTakeIds } from '../cloud/media-manifest';
import { projectIdOf, readProjectFile } from '../cloud/project-file';
import { SYNC_DELAY_MS } from '../cloud/project-sync';
import { useSessionStore } from '../host/account';
import { type SharedRef, sharedFilmRefOf, VIDEO_EDITOR_PATH } from '../host/share-address';
import { setAwaited } from '../model/awaited-takes';
import { restoreEdit, useCutting } from '../model/edit-store';
import { type Edit, EMPTY_EDIT } from '../model/timeline';
import { PROJECT_NAME_WORD, projectName } from '../projects/project-record';
import { keepAsNewProject, showProjects, startProjects } from '../projects/use-projects';
import { askServer, ServerRefusal } from '../storage/own-server';
import { loadTakes, useTakes } from '../storage/takes';
import { COPY_FAILED_WORDS, conflictCopyName, conflictPlan, HOLD_WORDS, keptCopyWords } from './shared-conflict';
import { readSharedAnswer, type SharedAccess, type SharedOrigin, seenWithDevice, sharedFileOf, sharedMark } from './shared-film-file';

export type SharedStatus = 'opening' | 'ready' | 'saving' | 'saved' | 'failed';

export type SharedLinkRole = 'view' | 'edit' | 'preview';

const SHARED_LINK_ROLES: readonly SharedLinkRole[] = ['view', 'edit', 'preview'];

export const sharedLinkRoleOf = (value: unknown): SharedLinkRole => SHARED_LINK_ROLES.find((role) => role === value) ?? 'view';

type SharedFilmState = {
  readonly ref: SharedRef | null;
  readonly title: string;
  readonly access: SharedAccess;
  readonly linkRole: SharedLinkRole;
  readonly needsSignIn: boolean;
  readonly needsPlan: boolean;
  readonly gone: boolean;
  readonly clipWords?: string | null;
  readonly mayManage: boolean;
  readonly status: SharedStatus;
  readonly message: string | null;
};

type Kept = { origin: SharedOrigin; version: number; mark: string };

const SHARED_ROUTE = '/api/video/shared';
const CONFLICT_STATUS = 409;
const LINK_GONE_CODE = 'link_gone';
const SHARED_LOCAL_ID = 'shared-project';
const UNREADABLE = 'This shared video project could not be read.';

export const NEWER_SHARED_WORDS = 'Someone else saved this shared project meanwhile; their newer copy is shown.';

const CLOSED: SharedFilmState = {
  ref: null,
  title: '',
  access: 'view',
  linkRole: 'view',
  needsSignIn: false,
  needsPlan: false,
  gone: false,
  mayManage: false,
  status: 'ready',
  message: null,
};

export const useSharedFilm = create<SharedFilmState>(() => CLOSED);

export type SharedEditPort = { readonly present: () => Edit; readonly restore: (edit: Edit) => void };

const CUTTING_PORT: SharedEditPort = { present: () => useCutting.getState().history.present, restore: restoreEdit };

let port: SharedEditPort = CUTTING_PORT;
let openedEdit: Edit = EMPTY_EDIT;

export function setSharedEditPort(next: SharedEditPort | null): void {
  port = next ?? CUTTING_PORT;
}

export function sharedOpenedEdit(): Edit {
  return openedEdit;
}

let kept: Kept | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let saving: Promise<void> | null = null;
let again = false;

export function sharedRefOfPage(): SharedRef | null {
  return typeof window === 'undefined' ? null : sharedFilmRefOf(window.location.search);
}

export function sharedFilmOpen(): boolean {
  return useSharedFilm.getState().ref !== null;
}

async function fetchShared(ref: SharedRef) {
  const body = await askServer(`${SHARED_ROUTE}?${new URLSearchParams(ref).toString()}`, 'GET');
  return { ...readSharedAnswer(body), linkRole: sharedLinkRoleOf(body.linkRole) };
}

function failed(message: string): Edit {
  useSharedFilm.setState({ status: 'failed', message });
  return EMPTY_EDIT;
}

async function loadShared(ref: SharedRef): Promise<Edit | null> {
  const answer = await fetchShared(ref);
  const file = readProjectFile(answer.json, projectIdOf(answer.json) ?? SHARED_LOCAL_ID, Date.now());
  if (!file) return null;
  await loadTakes();
  const takes = useTakes.getState().takes;
  const origin: SharedOrigin = { meta: file.meta, media: file.media, seen: file.edit.seen };
  kept = { origin, version: answer.version ?? 0, mark: sharedMark(sharedFileOf(origin, file.edit, takes)) };
  const used = new Set(usedTakeIds(file.edit));
  setAwaited(
    file.media
      .filter((entry) => used.has(entry.takeId))
      .map((entry) => ({ id: entry.takeId, name: entry.name, kind: entry.kind, durationMs: entry.durationMs })),
  );
  useSharedFilm.setState({
    title: answer.title || file.meta.name,
    access: answer.linkRole === 'preview' ? 'view' : answer.access,
    linkRole: answer.linkRole,
    needsSignIn: answer.needsSignIn,
    mayManage: answer.mayManage,
    status: 'ready',
    message: null,
  });
  openedEdit = seenWithDevice(
    file.edit,
    takes.map((take) => take.id),
  );
  return openedEdit;
}

export async function openSharedFilm(ref: SharedRef): Promise<Edit> {
  useSharedFilm.setState({ ...CLOSED, ref, status: 'opening' });
  try {
    return (await loadShared(ref)) ?? failed(UNREADABLE);
  } catch (error) {
    if (error instanceof ServerRefusal && error.code === LINK_GONE_CODE) useSharedFilm.setState({ gone: true });
    return failed(error instanceof Error ? error.message : UNREADABLE);
  }
}

export function setSharedClipWords(clipWords: string | null): void {
  useSharedFilm.setState({ clipWords });
}

export function keepSharedViewOnly(needsPlan: boolean): void {
  useSharedFilm.setState({ access: 'view', needsPlan });
}

export function markSharedFilmUnchanged(): void {
  if (!kept) return;
  kept = { ...kept, mark: sharedMark(sharedFileOf(kept.origin, port.present(), useTakes.getState().takes)) };
}

async function reopenNewer(ref: SharedRef, message: string = NEWER_SHARED_WORDS): Promise<void> {
  const newer = await loadShared(ref);
  if (!newer) return;
  port.restore(newer);
  useSharedFilm.setState({ status: 'saved', message });
}

async function keepEditAsOwn(name: string, edit: Edit): Promise<void> {
  await keepAsNewProject(projectName(name) ?? PROJECT_NAME_WORD, edit);
}

async function settleConflict(ref: SharedRef, changed: boolean): Promise<void> {
  const mayKeep = useSessionStore.getState().state === 'signed-in';
  const plan = conflictPlan({ changed, mayKeep });
  if (plan === 'reload') return reopenNewer(ref);
  if (plan === 'hold') {
    useSharedFilm.setState({ status: 'failed', message: HOLD_WORDS });
    return;
  }
  const copyName = projectName(conflictCopyName(useSharedFilm.getState().title)) ?? PROJECT_NAME_WORD;
  try {
    await keepEditAsOwn(copyName, port.present());
  } catch {
    useSharedFilm.setState({ status: 'failed', message: COPY_FAILED_WORDS });
    return;
  }
  return reopenNewer(ref, keptCopyWords(copyName));
}

async function saveNow(): Promise<void> {
  const { ref, access } = useSharedFilm.getState();
  if (!ref || access !== 'edit' || !kept) return;
  const file = sharedFileOf(kept.origin, port.present(), useTakes.getState().takes);
  const mark = sharedMark(file);
  if (mark === kept.mark) return;
  useSharedFilm.setState({ status: 'saving' });
  try {
    const body = await askServer(SHARED_ROUTE, 'PUT', { ...ref, version: kept.version, json: file });
    const document = typeof body.document === 'object' && body.document !== null ? (body.document as Record<string, unknown>) : {};
    kept = { ...kept, version: typeof document.version === 'number' ? document.version : kept.version + 1, mark };
    useSharedFilm.setState({ status: 'saved' });
  } catch (error) {
    if (error instanceof ServerRefusal && error.status === CONFLICT_STATUS) return settleConflict(ref, mark !== kept?.mark);
    useSharedFilm.setState({ status: 'failed', message: error instanceof Error ? error.message : UNREADABLE });
  }
}

function runSave(): void {
  if (saving) {
    again = true;
    return;
  }
  saving = saveNow()
    .catch(() => undefined)
    .finally(() => {
      saving = null;
      if (again) {
        again = false;
        runSave();
      }
    });
}

export function noteSharedEdit(): void {
  if (useSharedFilm.getState().access !== 'edit') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    runSave();
  }, SYNC_DELAY_MS);
}

function closeShared(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  kept = null;
  useSharedFilm.setState(CLOSED);
  window.history.replaceState(window.history.state, '', VIDEO_EDITOR_PATH);
}

export async function keepSharedCopy(): Promise<void> {
  const { title } = useSharedFilm.getState();
  const edit = port.present();
  await keepEditAsOwn(title, edit);
  closeShared();
}

export async function leaveSharedFilm(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
    await saveNow().catch(() => undefined);
  }
  await saving;
  closeShared();
  setAwaited([]);
  restoreEdit(await startProjects());
}

export async function openProjectsList(): Promise<void> {
  if (sharedFilmOpen()) await leaveSharedFilm();
  showProjects(true);
}
