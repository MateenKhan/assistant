import { FILM_EVENT_ACTIONS, FILM_EVENT_SCOPES, isFilmColour } from '../camera-kit/film-events/film-event-kinds';
import { COLOUR_SCOPE, type FilmEvent } from '../camera-kit/film-events/film-events';
import type { ShotSettings } from '../camera-kit/shots/library/resolve';
import type { ShotSegment } from '../camera-kit/shots/library/sequence';
import { defaultSettings, shotRowById } from '../camera-kit/shots/library/shot-table';
import { cleanSpeedCurve } from '../camera-kit/shots/library/speed-keys';
import type { CameraPose, Point3Mm } from '../camera-kit/shots/pose';
import { loadFilmEvents, useFilmEvents } from '../camera-screen/film-events-store';
import { type CentreChoice, type PathEnds, usePathStore } from '../camera-screen/path-store';
import { NO_SHOT_ID, useShotLibrary } from '../camera-screen/shot-library-store';
import { MAX_MOVE_SPEED, MIN_MOVE_SPEED, useCameraMoves } from '../camera-unit/move-store';
import { type EventRepeat, restoredRepeat } from '../event-list/event-repeat';
import { useSceneStore } from '../scene/store';
import { loadEventLoops, savedEventLoops } from './events/loop-file';
import { useEventLoops } from './events/loop-store';
import {
  applyMediaFilm,
  FILM_FILE_EXTENSION,
  FILM_KIND,
  FILM_VERSION,
  type FilmPart,
  filmNameFrom,
  MEDIA_FILM_PARTS,
  type MediaFilm,
  parsedFilmSound,
  partOf,
  type RawFilm,
  watchParts,
  writtenParts,
} from './film-media';
import { DESIGN_FILM_PART } from './project/film-design';
import type { SavedSound } from './sound/sound-save';
import './text-host';
import { installComposerHost } from './composer-host';
import { ensureInteriorEditorHost } from './interior-editor-host';

ensureInteriorEditorHost();
installComposerHost();

export { FILM_FILE_EXTENSION, FILM_KIND, FILM_VERSION };

const MAX_SEGMENTS = 24;
const MAX_EVENTS = 2000;
const MAX_ARC_DEG = 3600;

type FilmData = {
  readonly speed: number;
  readonly shots: {
    readonly shotId: string;
    readonly byId: Readonly<Record<string, ShotSettings>>;
    readonly sequence: readonly ShotSegment[];
    readonly nextSegmentKey: number;
  };
  readonly events: readonly FilmEvent[];
  readonly paths: {
    readonly linear: PathEnds;
    readonly circular: PathEnds;
    readonly centre: CentreChoice;
    readonly arcDeg: number;
    readonly arcToEnd: boolean;
    readonly direction: 'right' | 'left';
    readonly way: 'short' | 'long';
  };
  readonly sound?: SavedSound;
};

export type FilmFile = MediaFilm & {
  readonly loops?: ReturnType<typeof savedEventLoops>;
} & FilmData;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function wholeNumber(value: unknown): value is number {
  return finite(value) && Number.isInteger(value) && value >= 0;
}

function pointOf(raw: unknown): Point3Mm | null {
  return isRecord(raw) && finite(raw.x) && finite(raw.y) && finite(raw.z) ? { x: raw.x, y: raw.y, z: raw.z } : null;
}

function poseOf(raw: unknown): CameraPose | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  const position = pointOf(raw.position);
  if (!position || !finite(raw.yawDeg) || !finite(raw.pitchDeg) || !finite(raw.fovDeg)) return undefined;
  return { position, yawDeg: raw.yawDeg, pitchDeg: raw.pitchDeg, fovDeg: raw.fovDeg };
}

function endsOf(raw: unknown): PathEnds | null {
  if (!isRecord(raw)) return null;
  const start = poseOf(raw.start);
  const end = poseOf(raw.end);
  return start === undefined || end === undefined ? null : { start, end };
}

function centreOf(raw: unknown): CentreChoice | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === 'subject') return { kind: 'subject' };
  if (raw.kind === 'object')
    return typeof raw.objectId === 'string' && raw.objectId !== '' ? { kind: 'object', objectId: raw.objectId } : null;
  if (raw.kind === 'point') {
    const point = pointOf(raw.point);
    return point ? { kind: 'point', point } : null;
  }
  return null;
}

function settingsOf(raw: unknown, shotId: string): ShotSettings | null {
  const row = shotRowById(shotId);
  if (!row || !isRecord(raw) || !finite(raw.amount) || !finite(raw.seconds) || raw.seconds <= 0 || typeof raw.secondsTyped !== 'boolean')
    return null;
  if (raw.amount < row.amount.min || raw.amount > row.amount.max) return null;
  const curve = cleanSpeedCurve(raw.curve);
  return curve ? { amount: raw.amount, seconds: raw.seconds, secondsTyped: raw.secondsTyped, curve } : null;
}

function byIdOf(raw: unknown): Record<string, ShotSettings> | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, ShotSettings> = {};
  for (const [shotId, value] of Object.entries(raw)) {
    const settings = settingsOf(value, shotId);
    if (!settings) return null;
    out[shotId] = settings;
  }
  return out;
}

function sequenceOf(raw: unknown): ShotSegment[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_SEGMENTS) return null;
  const keys = new Set<number>();
  const out: ShotSegment[] = [];
  for (const item of raw) {
    if (!isRecord(item) || !wholeNumber(item.key) || keys.has(item.key) || typeof item.shotId !== 'string') return null;
    const settings = settingsOf(item.settings, item.shotId);
    if (!settings) return null;
    keys.add(item.key);
    const hold =
      typeof item.holdBeforeSeconds === 'number' && Number.isFinite(item.holdBeforeSeconds) && item.holdBeforeSeconds > 0
        ? item.holdBeforeSeconds
        : 0;
    out.push(
      hold > 0
        ? { key: item.key, shotId: item.shotId, settings, holdBeforeSeconds: hold }
        : { key: item.key, shotId: item.shotId, settings },
    );
  }
  return out;
}

function shotsOf(raw: unknown): FilmData['shots'] | null {
  if (
    !isRecord(raw) ||
    typeof raw.shotId !== 'string' ||
    (raw.shotId !== NO_SHOT_ID && !shotRowById(raw.shotId)) ||
    !wholeNumber(raw.nextSegmentKey)
  )
    return null;
  const byId = byIdOf(raw.byId);
  const sequence = sequenceOf(raw.sequence);
  if (!byId || !sequence || sequence.length === 1) return null;
  if (sequence.some((segment) => segment.key >= (raw.nextSegmentKey as number))) return null;
  return { shotId: raw.shotId, byId, sequence, nextSegmentKey: raw.nextSegmentKey };
}

function eventOf(raw: unknown): FilmEvent | null {
  if (!isRecord(raw) || !wholeNumber(raw.id) || !finite(raw.atSeconds) || raw.atSeconds < 0) return null;
  if (typeof raw.cupboardId !== 'string' || raw.cupboardId === '') return null;
  let repeat: { readonly repeat?: EventRepeat } = {};
  if (raw.repeat !== undefined) {
    const restored = restoredRepeat(raw.repeat);
    if (!isRecord(raw.repeat) || restored.kind !== raw.repeat.kind || restored.kind === 'none') return null;
    repeat = { repeat: restored };
  }
  const base = { id: raw.id, atSeconds: raw.atSeconds, cupboardId: raw.cupboardId, ...repeat };
  if (raw.scope === COLOUR_SCOPE)
    return isFilmColour(raw.colour) && raw.partId === null ? { ...base, scope: COLOUR_SCOPE, partId: null, colour: raw.colour } : null;
  const scope = FILM_EVENT_SCOPES.find((one) => one === raw.scope);
  const action = FILM_EVENT_ACTIONS.find((one) => one === raw.action);
  if (!scope || !action) return null;
  if (scope === 'part' ? typeof raw.partId !== 'string' || raw.partId === '' : raw.partId !== null) return null;
  return { ...base, scope, partId: raw.partId as string | null, action };
}

function eventsOf(raw: unknown): FilmEvent[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_EVENTS) return null;
  const ids = new Set<number>();
  const out: FilmEvent[] = [];
  for (const item of raw) {
    const event = eventOf(item);
    if (!event || ids.has(event.id)) return null;
    ids.add(event.id);
    out.push(event);
  }
  return out;
}

function pathsOf(raw: unknown): FilmData['paths'] | null {
  if (!isRecord(raw)) return null;
  const linear = endsOf(raw.linear);
  const circular = endsOf(raw.circular);
  const centre = centreOf(raw.centre);
  const { arcDeg, arcToEnd, direction, way } = raw;
  if (!linear || !circular || !centre || !finite(arcDeg) || arcDeg === 0 || Math.abs(arcDeg) > MAX_ARC_DEG || typeof arcToEnd !== 'boolean')
    return null;
  if ((direction !== 'right' && direction !== 'left') || (way !== 'short' && way !== 'long')) return null;
  return { linear, circular, centre, arcDeg, arcToEnd, direction, way };
}

export function parsedFilm(data: unknown): FilmData | null {
  if (!isRecord(data) || data.kind !== FILM_KIND || data.version !== FILM_VERSION) return null;
  const shots = shotsOf(data.shots);
  const events = eventsOf(data.events);
  const paths = pathsOf(data.paths);
  const { speed } = data;
  if (!shots || !events || !paths || !finite(speed) || speed < MIN_MOVE_SPEED || speed > MAX_MOVE_SPEED) return null;
  const sound = parsedFilmSound(data as RawFilm);
  if (sound === null) return null;
  return { speed, shots, events, paths, ...(sound ? { sound } : {}) };
}

function savedShots(): FilmData['shots'] {
  const library = useShotLibrary.getState();
  const byId: Record<string, ShotSettings> = { ...library.byId };
  if (library.sequence.length < 2 && !byId[library.shotId]) {
    const row = shotRowById(library.shotId);
    if (row) byId[library.shotId] = defaultSettings(row);
  }
  return { shotId: library.shotId, byId, sequence: library.sequence, nextSegmentKey: library.nextSegmentKey };
}

function savedPaths(): FilmData['paths'] {
  const { linear, circular, centre, arcDeg, arcToEnd, direction, way } = usePathStore.getState();
  return { linear, circular, centre, arcDeg, arcToEnd, direction, way };
}

export const FILM_PARTS: readonly FilmPart[] = [
  ...MEDIA_FILM_PARTS,
  {
    part: 'loops',
    stores: [useEventLoops],
    kept: () => [useEventLoops.getState().loops],
    write: () => partOf('loops', savedEventLoops()),
  },
  {
    part: 'speed',
    stores: [useCameraMoves],
    kept: () => [useCameraMoves.getState().speed],
    write: () => partOf('speed', useCameraMoves.getState().speed),
  },
  {
    part: 'shots',
    stores: [useShotLibrary],
    kept: () => {
      const { shotId, byId, sequence, nextSegmentKey } = useShotLibrary.getState();
      return [shotId, byId, sequence, nextSegmentKey];
    },
    write: () => partOf('shots', savedShots()),
  },
  {
    part: 'events',
    stores: [useFilmEvents],
    kept: () => [useFilmEvents.getState().events],
    write: () => partOf('events', useFilmEvents.getState().events),
  },
  {
    part: 'paths',
    stores: [usePathStore],
    kept: () => Object.values(savedPaths()),
    write: () => partOf('paths', savedPaths()),
  },
  DESIGN_FILM_PART,
];

export function watchFilm(changed: () => void): (() => void)[] {
  return watchParts(FILM_PARTS, changed);
}

export function currentFilm(): FilmFile {
  return { kind: FILM_KIND, version: FILM_VERSION, ...writtenParts(FILM_PARTS) } as FilmFile;
}

export function filmFileText(): string {
  return JSON.stringify(currentFilm());
}

export function filmFileName(): string {
  return filmNameFrom(useSceneStore.getState().title);
}

export function applyFilm(data: unknown): boolean {
  const film = parsedFilm(data);
  if (!film) return false;
  useShotLibrary.setState({
    shotId: film.shots.shotId,
    thenId: null,
    byId: film.shots.byId,
    sequence: film.shots.sequence,
    selectedKey: null,
    nextSegmentKey: film.shots.nextSegmentKey,
  });
  loadFilmEvents(film.events);
  loadEventLoops((data as { readonly loops?: unknown }).loops, new Set(film.events.map((event) => event.id)));
  usePathStore.setState(film.paths);
  useCameraMoves.setState({ speed: film.speed });
  applyMediaFilm(data as RawFilm, film.sound);
  return true;
}

export async function openFilmFile(data: unknown): Promise<boolean> {
  if (parsedFilm(data) === null) return false;
  const { openAnimate } = await import('./open-animate');
  if (!(await openAnimate())) return false;
  return applyFilm(data);
}
