import { useEffect } from 'react';
import { restoredEdit } from '../../cutting-room/model/restore';
import { type Edit, EMPTY_EDIT } from '../../cutting-room/model/timeline';
import { projectFacts } from '../../cutting-room/projects/project-record';
import { projectStore } from '../../cutting-room/projects/projects-source';
import { currentProjectId, noteFacts, startProjects, unsavedNoteKey, useProjects } from '../../cutting-room/projects/use-projects';
import { noteSharedEdit, sharedFilmOpen } from '../../cutting-room/share/shared-film';
import { dropUnsaved, holdUnsaved, newestKept, pageNotes, unsavedState } from '../../cutting-room/storage/unsaved-state';
import type { FilmCodec } from '../../packages/video-editor';
import { useAnimate } from '../animate-store';
import { keepsSettled } from '../../cutting-room/storage/media-keeps';
import { animateSurface } from '../animate-surface';
import { changeTarget, linkSharedFilm, openPageSharedFilm } from './animate-shared-save';

const SAVE_DELAY_MS = 1500;

let timer: ReturnType<typeof setTimeout> | null = null;
let applying = false;
let pendingId: string | null = null;
let film: FilmCodec | null = null;
let starting: Promise<void> | null = null;
let opening: unknown;
let keeper: FilmKeeper | null = null;
let lastSave: Promise<void> = Promise.resolve();

export function projectsReady(): boolean {
  return currentProjectId() !== null;
}

export function animateSavePending(): boolean {
  return pendingId !== null;
}

function filmOf(saved: unknown): unknown {
  return typeof saved === 'object' && saved !== null && 'film' in saved ? (saved as { readonly film: unknown }).film : undefined;
}

async function editWithFilm(id: string): Promise<Edit> {
  const before = restoredEdit(await projectStore().get(id)) ?? EMPTY_EDIT;
  return { ...before, film: film?.current() };
}

async function saveNow(): Promise<void> {
  const id = pendingId;
  pendingId = null;
  if (id === null) return;
  try {
    const edit = await editWithFilm(id);
    const facts = projectFacts(edit);
    const withLength = { ...facts, lengthMs: Math.max(facts.lengthMs, useAnimate.getState().lengthMs) };
    await projectStore().update(id, edit, withLength);
    noteFacts(id, withLength);
  } catch (error) {
    pendingId ??= id;
    throw error;
  }
  if (pendingId !== id) dropUnsaved(pageNotes(), unsavedNoteKey(id));
}

export function flushAnimateSave(): Promise<void> {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  return saveNow();
}

function changed(): void {
  if (applying || film === null) return;
  const target = changeTarget();
  if (target === 'shared-owner') return noteSharedEdit();
  const id = currentProjectId();
  if (target === 'nowhere' || id === null) return;
  pendingId = id;
  holdUnsaved(pageNotes(), unsavedNoteKey(id), { ...EMPTY_EDIT, film: film.current() });
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    saveNow().catch(() => undefined);
  }, SAVE_DELAY_MS);
}

function applySaved(saved: unknown): void {
  if (saved === undefined || film === null) return;
  applying = true;
  try {
    film.apply(saved);
  } finally {
    applying = false;
  }
}

async function keptFilmOf(id: string): Promise<unknown> {
  return filmOf(newestKept(unsavedState(pageNotes(), unsavedNoteKey(id)), await projectStore().get(id)));
}

async function openFilmOf(id: string): Promise<void> {
  applySaved(await keptFilmOf(id));
}

export type FilmKeeper = { readonly open: (saved: unknown) => void; readonly stop: () => void };

export function keepFilm(codec: FilmCodec, onChange: () => void): FilmKeeper {
  let open = false;
  let editedEarly = false;
  let applyingSaved = false;
  const stops = codec.watch(() => {
    if (applyingSaved) return;
    if (open) onChange();
    else editedEarly = true;
  });
  return {
    open: (saved) => {
      if (open) return;
      open = true;
      if (editedEarly) return onChange();
      if (saved === undefined) return;
      applyingSaved = true;
      try {
        codec.apply(saved);
      } finally {
        applyingSaved = false;
      }
    },
    stop: () => {
      for (const stop of stops) stop();
    },
  };
}

function openedAtOf(id: string | null): number | null {
  if (id === null) return null;
  return useProjects.getState().index.projects.find((meta) => meta.id === id)?.openedAt ?? null;
}

function warnWhileSaving(event: BeforeUnloadEvent): void {
  if (!animateSavePending()) return;
  flushAnimateSave().catch(() => undefined);
  event.preventDefault();
}

function follow(): () => void {
  let openedId = currentProjectId();
  let openedAt = openedAtOf(openedId);
  keeper?.open(opening);
  opening = undefined;
  const stops = [
    useProjects.subscribe((state) => {
      const next = state.loaded ? state.index.currentId : null;
      const nextAt = openedAtOf(next);
      if (next === openedId && nextAt === openedAt) return;
      const before = openedId;
      openedId = next;
      openedAt = nextAt;
      if (before !== null && before !== next && pendingId === before) flushAnimateSave().catch(() => undefined);
      if (next !== null && !sharedFilmOpen()) void openFilmOf(next);
    }),
  ];
  window.addEventListener('beforeunload', warnWhileSaving);
  return () => {
    for (const stop of stops) stop();
    window.removeEventListener('beforeunload', warnWhileSaving);
    const id = currentProjectId();
    lastSave = keepsSettled()
      .then((kept) => {
        if (kept && id !== null) pendingId = id;
        return flushAnimateSave();
      })
      .catch(() => undefined);
  };
}

async function start(): Promise<void> {
  await lastSave;
  const surface = animateSurface();
  film = await surface.film();
  keeper ??= keepFilm(film, changed);
  linkSharedFilm(film, applySaved);
  const sharedFilm = surface.opensProjectAtStart ? await openPageSharedFilm() : undefined;
  if (!useProjects.getState().loaded) await startProjects();
  const id = currentProjectId();
  if (sharedFilmOpen()) opening = surface.opensProjectAtStart ? sharedFilm : undefined;
  else opening = id === null ? undefined : await keptFilmOf(id);
}

function ready(): Promise<void> {
  starting ??= start().catch((error: unknown) => {
    starting = null;
    throw error;
  });
  return starting;
}

export function forgetOpenedFilm(): void {
  keeper?.stop();
  keeper = null;
  starting = null;
  opening = undefined;
}

export function prepareAnimateProjects(): void {
  ready().catch(() => undefined);
}

export function useAnimateProjects(): void {
  useEffect(() => {
    let stop: (() => void) | null = null;
    let live = true;
    void ready()
      .catch(() => undefined)
      .then(() => {
        if (live) stop = follow();
      });
    return () => {
      live = false;
      stop?.();
    };
  }, []);
}
