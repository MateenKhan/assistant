import { type AdjustmentLayer, restoreAdjustments, savedAdjustments } from '../adjust/adjustment-store';
import type { MediaEntry } from '../../cutting-room/cloud/media-manifest';
import { readPieceEffects } from '../../cutting-room/model/piece-effects';
import { restoredMotion } from '../../cutting-room/model/piece-keyframes';
import { isSpeed } from '../../cutting-room/model/timeline';
import { readPlacement } from '../../cutting-room/placement/saved-placement';
import { restoredShape } from '../../cutting-room/plain/film-shapes';
import { FIT_MODES, type FitMode } from '../../cutting-room/plain/framing';
import { freeMediaLink, makeMediaLink } from '../../cutting-room/storage/media-links';
import type { Take } from '../../cutting-room/storage/takes';
import { type CropShares, useVideoClips, type VideoClip } from '../video-clips';
import { loadCloudClips, stopCloudClips } from './cloud-clips';
import { readClipMask } from './mask-model';
import { setCustomFrame, setFilmFps, setFilmShape, useAnimateMedia } from './media-store';
import { keptTakes, takeFor } from './media-takes';

const MS_PER_SECOND = 1000;
export const MOST_CROP_SHARE = 0.45;
const MOST_MEDIA_ID_LETTERS = 128;
const SLOT_NAME = 'Slot';

type SavedClip = Omit<VideoClip, 'url' | 'id' | 'recorded' | 'missing'>;

export type SavedMedia = {
  readonly shape?: string;
  readonly frame?: { readonly width: number; readonly height: number };
  readonly fps?: number;
  readonly adjustments?: readonly AdjustmentLayer[];
  readonly clips: readonly SavedClip[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isMediaId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MOST_MEDIA_ID_LETTERS;
}

function finiteOr(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function currentMedia(): SavedMedia | undefined {
  const { clips } = useVideoClips.getState();
  const { shape, custom, fps } = useAnimateMedia.getState();
  const adjustments = savedAdjustments();
  if (clips.length === 0 && !shape && !custom && fps === undefined && !adjustments) return undefined;
  return {
    ...(adjustments ? { adjustments } : {}),
    ...(shape ? { shape } : {}),
    ...(custom ? { frame: custom } : {}),
    ...(fps !== undefined ? { fps } : {}),
    clips: clips.map(({ url: _url, id: _id, recorded: _recorded, missing, slot, ...rest }) =>
      missing === 'slot' ? { ...rest, slot } : rest,
    ),
  };
}

function settingsOf(raw: Record<string, unknown>): Partial<VideoClip> {
  const motion = restoredMotion({
    kind: 'still' as const,
    keyframes: raw.keyframes as VideoClip['keyframes'],
  });
  const fit = FIT_MODES.find((mode: FitMode) => mode === raw.fit);
  const speed = finiteOr(raw.speed);
  const inMs = finiteOr(raw.inMs);
  const outMs = finiteOr(raw.outMs);
  const volume = finiteOr(raw.volume);
  const opacity = finiteOr(raw.opacity);
  const mask = readClipMask(raw.mask);
  return {
    ...(inMs !== undefined ? { inMs } : {}),
    ...(outMs !== undefined ? { outMs } : {}),
    ...(speed !== undefined && isSpeed(speed) ? { speed } : {}),
    ...(volume !== undefined ? { volume: Math.max(0, volume) } : {}),
    muted: raw.muted === true,
    reversed: raw.reversed === true,
    effects: readPieceEffects(raw.effects),
    placement: raw.placement === undefined ? undefined : readPlacement(raw.placement),
    keyframes: motion.keyframes,
    ...(opacity !== undefined && opacity < 1 ? { opacity: Math.max(0, opacity) } : {}),
    ...(mask ? { mask } : {}),
    fit,
  };
}

export function cropWithin(sides: readonly number[]): CropShares | undefined {
  const [left, top, right, bottom] = sides.map((side) => Math.min(MOST_CROP_SHARE, Math.max(0, side)));
  if (left === 0 && top === 0 && right === 0 && bottom === 0) return undefined;
  return { left, top, right, bottom };
}

function cropOf(raw: unknown): CropShares | undefined {
  if (!isRecord(raw)) return undefined;
  return cropWithin([raw.left, raw.top, raw.right, raw.bottom].map((value) => finiteOr(value) ?? 0));
}

function entryOf(raw: Record<string, unknown>): MediaEntry {
  return {
    takeId: typeof raw.takeId === 'string' ? raw.takeId : '',
    name: String(raw.name),
    kind: raw.kind === 'photo' ? 'photo' : 'video',
    durationMs: finiteOr(raw.sourceMs) ?? (finiteOr(raw.seconds) ?? 0) * MS_PER_SECOND,
  };
}

function slotNumber(raw: Record<string, unknown>): number | undefined {
  const { slot } = raw;
  return typeof slot === 'number' && Number.isInteger(slot) && slot > 0 && !raw.takeId && !raw.mediaId ? slot : undefined;
}

function takeLinks(take: Take | null, entry: MediaEntry, mediaId: string | undefined, slot: number | undefined): Partial<VideoClip> {
  if (slot !== undefined) return { url: '', missing: 'slot', slot };
  if (take) return { url: makeMediaLink(take.blob), takeId: take.id };
  return {
    url: '',
    ...(entry.takeId ? { takeId: entry.takeId } : {}),
    missing: mediaId ? 'loading' : 'absent',
  };
}

function restoredClip(raw: Record<string, unknown>, take: Take | null, index: number): VideoClip {
  const entry = entryOf(raw);
  const crop = cropOf(raw.crop);
  const mediaId = isMediaId(raw.mediaId) ? raw.mediaId : undefined;
  const slot = slotNumber(raw);
  const lengthMs = take?.durationMs ?? entry.durationMs;
  return {
    id: `video-restored-${Date.now().toString(36)}-${index}`,
    name: slot === undefined ? entry.name : `${SLOT_NAME} ${slot}`,
    url: '',
    kind: entry.kind,
    startS: finiteOr(raw.startS) ?? 0,
    seconds: finiteOr(raw.seconds) ?? lengthMs / MS_PER_SECOND,
    sourceMs: finiteOr(raw.sourceMs) ?? lengthMs,
    ...takeLinks(take, entry, mediaId, slot),
    ...(mediaId ? { mediaId } : {}),
    ...settingsOf(raw),
    ...(crop ? { crop } : {}),
  };
}

export function restoredClips(saved: readonly unknown[], takes: readonly Take[]): readonly VideoClip[] {
  return saved.flatMap((raw, index) => {
    if (!isRecord(raw)) return [];
    if (slotNumber(raw) !== undefined) return [restoredClip(raw, null, index)];
    if (typeof raw.name !== 'string') return [];
    return [restoredClip(raw, takeFor(entryOf(raw), takes), index)];
  });
}

let openedFilm = 0;

async function restoreClips(saved: readonly unknown[]): Promise<void> {
  openedFilm += 1;
  const film = openedFilm;
  stopCloudClips();
  const takes = await keptTakes();
  if (film !== openedFilm) return;
  const restored = restoredClips(saved, takes);
  for (const clip of useVideoClips.getState().clips) if (clip.url) freeMediaLink(clip.url);
  useVideoClips.setState({
    clips: restored,
    selectedId: null,
    previewId: null,
  });
  if (restored.some((clip) => clip.missing === 'loading')) void loadCloudClips();
}

export function applyMedia(saved: unknown): void {
  const record = isRecord(saved) ? saved : {};
  setFilmShape(restoredShape(record.shape));
  const frame = isRecord(record.frame) ? record.frame : null;
  if (frame && typeof frame.width === 'number' && typeof frame.height === 'number') setCustomFrame(frame.width, frame.height);
  setFilmFps(typeof record.fps === 'number' ? record.fps : undefined);
  restoreAdjustments(record.adjustments);
  void restoreClips(Array.isArray(record.clips) ? record.clips : []);
}
