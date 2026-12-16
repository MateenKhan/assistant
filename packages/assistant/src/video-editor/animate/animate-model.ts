import { type FilmEvent, type FilmEventScope, isColourEvent, type MotionEvent } from '../camera-kit/film-events/film-events';
import type { ShotSettings } from '../camera-kit/shots/library/resolve';
import type { ShotSegment } from '../camera-kit/shots/library/sequence';
import { shotRowById } from '../camera-kit/shots/library/shot-table';
import { inSequence, settingsFor } from '../camera-screen/shot-library-store';

export const SINGLE_SHOT_KEY = -1;
export const MARK_SECONDS = 0.6;

export type CameraBlock = {
  readonly key: number;
  readonly shotId: string;
  readonly name: string;
  readonly startS: number;
  readonly seconds: number;
  readonly settings: ShotSettings;
};

export type EventBlock = {
  readonly key: number;
  readonly ids: readonly number[];
  readonly lane: 'motion' | 'style';
  readonly name: string;
  readonly startS: number;
  readonly endS: number;
  readonly resizable: boolean;
  readonly colour: string | null;
  readonly scope: FilmEventScope | null;
};

type LibraryView = {
  readonly shotId: string;
  readonly byId: Readonly<Record<string, ShotSettings>>;
  readonly sequence: readonly ShotSegment[];
};

type ToWall = (planSeconds: number) => number;

const SCOPE_NAME: Readonly<Record<FilmEventScope, string>> = {
  doors: 'Doors',
  drawers: 'Drawers',
  everything: 'Doors and drawers',
  part: 'One part',
};

function partsOf(library: LibraryView): { key: number; shotId: string; settings: ShotSettings; holdBeforeSeconds?: number }[] {
  if (inSequence(library.sequence))
    return library.sequence.map((segment) => ({
      key: segment.key,
      shotId: segment.shotId,
      settings: segment.settings,
      holdBeforeSeconds: segment.holdBeforeSeconds,
    }));
  const settings = settingsFor(library.byId, library.shotId);
  return settings ? [{ key: SINGLE_SHOT_KEY, shotId: library.shotId, settings }] : [];
}

function withoutHolds(parts: readonly { holdBeforeSeconds?: number }[], played: readonly number[] | null): readonly number[] | null {
  if (played === null) return null;
  const holds = parts.filter((part) => (part.holdBeforeSeconds ?? 0) > 0).length;
  if (holds === 0 || played.length !== parts.length + holds) return played;
  const kept: number[] = [];
  let at = 0;
  for (const part of parts) {
    if ((part.holdBeforeSeconds ?? 0) > 0) at += 1;
    kept.push(played[at]);
    at += 1;
  }
  return kept;
}

export function cameraBlocks(library: LibraryView, toWall: ToWall, playedSeconds: readonly number[] | null, totalS: number): CameraBlock[] {
  const parts = partsOf(library);
  const shotsPlayed = withoutHolds(parts, playedSeconds);
  const played = shotsPlayed !== null && shotsPlayed.length === parts.length ? shotsPlayed : null;
  const raw = parts.map((part, index) => toWall(played ? played[index] : part.settings.seconds));
  const sum = raw.reduce((total, seconds) => total + seconds, 0);
  const scale = played === null && totalS > 0 && sum > 0 ? totalS / sum : 1;
  let at = 0;
  return parts.map((part, index) => {
    const seconds = raw[index] * scale;
    at += toWall(part.holdBeforeSeconds ?? 0) * scale;
    const block = { ...part, name: shotRowById(part.shotId)?.tradeName ?? part.shotId, startS: at, seconds };
    at += seconds;
    return block;
  });
}

export function cameraBlocksAt(
  library: LibraryView,
  toWall: ToWall,
  times: ReadonlyMap<number, { readonly startSeconds: number; readonly seconds: number }>,
): CameraBlock[] {
  return partsOf(library).flatMap((part) => {
    const time = times.get(part.key);
    if (!time) return [];
    return [
      {
        ...part,
        name: shotRowById(part.shotId)?.tradeName ?? part.shotId,
        startS: toWall(time.startSeconds),
        seconds: toWall(time.seconds),
      },
    ];
  });
}

function sameTarget(a: MotionEvent, b: MotionEvent): boolean {
  return a.cupboardId === b.cupboardId && a.scope === b.scope && a.partId === b.partId;
}

export function motionBlocks(events: readonly FilmEvent[], toWall: ToWall, endS: number): EventBlock[] {
  const motions = events.filter((event): event is MotionEvent => !isColourEvent(event));
  const used = new Set<number>();
  const blocks: EventBlock[] = [];
  for (const event of motions) {
    if (used.has(event.id)) continue;
    used.add(event.id);
    const name = SCOPE_NAME[event.scope];
    const startS = toWall(event.atSeconds);
    if (event.action === 'close') {
      blocks.push({
        key: event.id,
        ids: [event.id],
        lane: 'motion',
        name: `${name} · close`,
        startS,
        endS: startS + MARK_SECONDS,
        resizable: false,
        colour: null,
        scope: event.scope,
      });
      continue;
    }
    const close = motions.find(
      (other) => !used.has(other.id) && other.action === 'close' && sameTarget(other, event) && other.atSeconds >= event.atSeconds,
    );
    if (close) {
      used.add(close.id);
      blocks.push({
        key: event.id,
        ids: [event.id, close.id],
        lane: 'motion',
        name: `${name} · open → close`,
        startS,
        endS: toWall(close.atSeconds),
        resizable: true,
        colour: null,
        scope: event.scope,
      });
      continue;
    }
    blocks.push({
      key: event.id,
      ids: [event.id],
      lane: 'motion',
      name: `${name} · open`,
      startS,
      endS: Math.max(startS + MARK_SECONDS, endS),
      resizable: false,
      colour: null,
      scope: event.scope,
    });
  }
  return blocks;
}

export function styleBlocks(events: readonly FilmEvent[], toWall: ToWall): EventBlock[] {
  return events.filter(isColourEvent).map((event) => {
    const startS = toWall(event.atSeconds);
    return {
      key: event.id,
      ids: [event.id],
      lane: 'style',
      name: 'Finish swap',
      startS,
      endS: startS + MARK_SECONDS,
      resizable: false,
      colour: event.colour,
      scope: null,
    };
  });
}

export function spanLabel(startS: number, endS: number): string {
  return `${startS.toFixed(1)}–${endS.toFixed(1)} s`;
}
