import type { FilmEventScope } from '../camera-kit/film-events/film-events';
import { patchSegment } from '../camera-kit/shots/library/sequence';
import { filmedCupboardId } from '../camera-screen/film-event-parts';
import { addFilmEvent, removeFilmEvent, replaceFilmEvents, retimeFilmEvent, useFilmEvents } from '../camera-screen/film-events-store';
import { layeredShotTimes, libraryShotNow } from '../camera-screen/library-shot';
import { hasShot, inSequence, useShotLibrary } from '../camera-screen/shot-library-store';
import { useCameraMoves } from '../camera-unit/move-store';
import { isCupboard } from '../scene/document';
import { useSceneStore } from '../scene/store';
import { type CameraBlock, cameraBlocks, cameraBlocksAt, SINGLE_SHOT_KEY } from './animate-model';
import { useAnimate } from './animate-store';
import { planSecondsAtWall, wallSecondsOfPlan } from './legacy/watch/speed-clock';
import { appendLibraryShot, playLibraryShot, playSequence, removeSegmentAndHold } from './legacy/watch/watch-replay';
import { keepOnTrackOf } from './tracks/camera-tracks';

const MS_PER_SECOND = 1000;
export const MIN_SHOT_SECONDS = 0.5;
export const OPEN_HOLD_SECONDS = 3.4;
export const SWAP_COLOURS: readonly string[] = ['#3b2a1e', '#d9d2c5', '#5a6b5a', '#1f2a3a', '#9b6b43'];

function speed(): number {
  const value = useCameraMoves.getState().speed;
  return value > 0 ? value : 1;
}

export function toWall(planSeconds: number): number {
  return wallSecondsOfPlan(planSeconds, speed());
}

export function toPlan(wallSeconds: number): number {
  return planSecondsAtWall(Math.max(0, wallSeconds), speed());
}

type Library = ReturnType<typeof useShotLibrary.getState>;

export function shotBlocks(library: Library = useShotLibrary.getState()): CameraBlock[] {
  const layered = layeredShotTimes();
  if (layered) return cameraBlocksAt(library, toWall, layered);
  const result = libraryShotNow();
  const played = result.ok ? result.shot.moves.map((move) => move.durationSeconds ?? 0) : null;
  return cameraBlocks(library, toWall, played, useAnimate.getState().lengthMs / MS_PER_SECOND);
}

export function eventCupboardId(): string | null {
  const filmed = filmedCupboardId();
  if (filmed !== null) return filmed;
  return useSceneStore.getState().objects.find(isCupboard)?.id ?? null;
}

export function addShotAtEnd(shotId: string): boolean {
  const library = useShotLibrary.getState();
  if (!hasShot(library)) {
    playLibraryShot(shotId);
    return hasShot(useShotLibrary.getState());
  }
  if (inSequence(library.sequence)) library.selectSegment(library.sequence[library.sequence.length - 1].key);
  return appendLibraryShot(shotId);
}

export function resizeShot(key: number, wallSeconds: number): void {
  const seconds = toPlan(Math.max(MIN_SHOT_SECONDS, wallSeconds));
  const library = useShotLibrary.getState();
  if (key === SINGLE_SHOT_KEY || !inSequence(library.sequence)) {
    library.setSeconds(seconds);
    playLibraryShot(library.shotId);
    return;
  }
  useShotLibrary.setState({ sequence: patchSegment(library.sequence, key, (settings) => ({ ...settings, seconds, secondsTyped: true })) });
  playSequence();
}

export function moveShot(key: number, index: number): void {
  const library = useShotLibrary.getState();
  if (!inSequence(library.sequence)) return;
  library.moveSegmentTo(key, index);
  playSequence();
}

export function removeShot(key: number): boolean {
  const library = useShotLibrary.getState();
  if (!inSequence(library.sequence)) {
    if (key !== SINGLE_SHOT_KEY || !hasShot(library)) return false;
    library.clearShot();
    return true;
  }
  removeSegmentAndHold(key);
  return true;
}

export function addOpenClose(scope: FilmEventScope, atWallSeconds: number): boolean {
  const cupboardId = eventCupboardId();
  if (cupboardId === null) return false;
  addFilmEvent({ atSeconds: toPlan(atWallSeconds), cupboardId, scope, partId: null, action: 'open' });
  addFilmEvent({ atSeconds: toPlan(atWallSeconds + OPEN_HOLD_SECONDS), cupboardId, scope, partId: null, action: 'close' });
  return true;
}

export function addFinishSwap(atWallSeconds: number): boolean {
  const cupboardId = eventCupboardId();
  if (cupboardId === null) return false;
  const used = useFilmEvents.getState().events.filter((event) => event.scope === 'colour').length;
  addFilmEvent({
    atSeconds: toPlan(atWallSeconds),
    cupboardId,
    scope: 'colour',
    partId: null,
    colour: SWAP_COLOURS[used % SWAP_COLOURS.length],
  });
  return true;
}

export function setSwapColour(id: number, colour: string): void {
  const { events } = useFilmEvents.getState();
  replaceFilmEvents(events.map((event) => (event.id === id && event.scope === 'colour' ? { ...event, colour } : event)));
}

export function shiftEvents(ids: readonly number[], byWallSeconds: number): void {
  const { events } = useFilmEvents.getState();
  for (const id of ids) {
    const event = events.find((one) => one.id === id);
    if (event) retimeFilmEvent(id, toPlan(Math.max(0, toWall(event.atSeconds) + byWallSeconds)));
  }
}

export function setEventEnd(ids: readonly number[], endWallSeconds: number): void {
  if (ids.length < 2) return;
  const { events } = useFilmEvents.getState();
  const open = events.find((event) => event.id === ids[0]);
  if (!open) return;
  retimeFilmEvent(ids[1], toPlan(Math.max(toWall(open.atSeconds) + MIN_SHOT_SECONDS, endWallSeconds)));
}

export function removeEvents(ids: readonly number[]): void {
  for (const id of ids) removeFilmEvent(id);
}

export function setShotAmount(key: number, amount: number): void {
  const library = useShotLibrary.getState();
  if (key === SINGLE_SHOT_KEY || !inSequence(library.sequence)) {
    library.setAmount(amount);
    playLibraryShot(library.shotId);
    return;
  }
  library.setSegmentAmount(key, amount);
  playSequence();
}

export function setEventStart(ids: readonly number[], startWallSeconds: number): void {
  const { events } = useFilmEvents.getState();
  const first = events.find((event) => event.id === ids[0]);
  if (!first) return;
  shiftEvents(ids, Math.max(0, startWallSeconds) - toWall(first.atSeconds));
}

export function setEventScope(ids: readonly number[], scope: FilmEventScope): void {
  const wanted = new Set(ids);
  const { events } = useFilmEvents.getState();
  replaceFilmEvents(events.map((event) => (wanted.has(event.id) && event.scope !== 'colour' ? { ...event, scope, partId: null } : event)));
}

export function splitShotAtPlayhead(key: number, playWallSeconds: number): void {
  const blocks = shotBlocks();
  const index = blocks.findIndex((block) => block.key === key);
  if (index < 0) return;
  const block = blocks[index];
  const offset = playWallSeconds - block.startS;
  const firstWall = offset >= MIN_SHOT_SECONDS && block.seconds - offset >= MIN_SHOT_SECONDS ? offset : block.seconds / 2;
  const secondWall = block.seconds - firstWall;
  if (firstWall < MIN_SHOT_SECONDS || secondWall < MIN_SHOT_SECONDS) return;
  resizeShot(key, firstWall);
  if (appendLibraryShot(block.shotId)) {
    const updated = useShotLibrary.getState().sequence;
    const appended = updated[updated.length - 1];
    if (appended) {
      keepOnTrackOf(appended.key, key);
      resizeShot(appended.key, secondWall);
      if (inSequence(updated)) {
        useShotLibrary.getState().moveSegmentTo(appended.key, index + 1);
        playSequence();
      }
    }
  }
}

export function duplicateShot(key: number): void {
  const blocks = shotBlocks();
  const index = blocks.findIndex((block) => block.key === key);
  if (index < 0) return;
  const block = blocks[index];
  if (appendLibraryShot(block.shotId)) {
    const updated = useShotLibrary.getState().sequence;
    const appended = updated[updated.length - 1];
    if (appended) {
      keepOnTrackOf(appended.key, key);
      resizeShot(appended.key, block.seconds);
      if (inSequence(updated)) {
        useShotLibrary.getState().moveSegmentTo(appended.key, index + 1);
        playSequence();
      }
    }
  }
}

export function shotKeyAtTime(playWallSeconds: number): number | null {
  const blocks = shotBlocks();
  const hit = blocks.find((b) => playWallSeconds >= b.startS && playWallSeconds <= b.startS + b.seconds);
  return hit?.key ?? blocks[0]?.key ?? null;
}
