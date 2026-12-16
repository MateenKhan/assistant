import { withSavedPattern } from '../beatmaker/saved-pattern';
import { restoredBeatSound as restoredBeats } from '../drums/restore-beat-sound';
import { withSavedEqualiser } from '../equaliser/saved-equaliser';
import { type ListedEvent, restoredEventList } from '../host/event-list-data';
import { restoredEvenLoudness } from '../plain/film-loudness';
import { restoredShape } from '../plain/film-shapes';
import { restoredFraming } from '../plain/framing';
import { restoredDressing } from './piece-dressing';
import { restoredMotion } from './piece-keyframes';
import { savedAudioClip } from './saved-fades';
import { restoredTextTracks } from './saved-text';
import {
  type AudioClip,
  type AudioTrack,
  audioClip,
  type Clip,
  type Edit,
  FADE_MS,
  FULL_VOLUME,
  hasTake,
  type Logo,
  type PlacedClip,
  totalDurationMs,
  type VideoTrack,
  withFadesFitted,
} from './timeline';
import { restoredTransitions } from './transitions';

type LegacyMusic = { readonly fileId: string; readonly name: string; readonly volume: number };
type Saved = {
  readonly clips?: unknown;
  readonly film?: unknown;
  readonly logo?: Logo | null;
  readonly audio?: unknown;
  readonly seen?: unknown;
  readonly music?: LegacyMusic | null;
  readonly videoLayers?: unknown;
  readonly audioLayers?: unknown;
  readonly textTracks?: unknown;
  readonly switchedOff?: unknown;
  readonly transitions?: unknown;
  readonly shape?: unknown;
  readonly evenLoudness?: unknown;
  readonly eventList?: unknown;
};
type SavedTrack = { readonly id?: unknown; readonly items?: unknown };

const LEGACY_MUSIC_ID = 'music-kept';

function listedEventsOf(saved: unknown): { readonly eventList?: readonly ListedEvent[] } {
  const eventList = restoredEventList(saved);
  return eventList.length > 0 ? { eventList } : {};
}

function restoredPiece<T extends Clip>(saved: T): T {
  return withBeats(restoredMotion(restoredFraming(restoredDressing(withSavedEqualiser(withVolume(saved))))));
}

function withBeats<T extends Clip | AudioClip>(clip: T): T {
  if (!('beats' in clip)) return clip;
  const { beats, ...rest } = clip as T & { readonly beats?: unknown };
  const kept = restoredBeats(beats);
  return (kept ? { ...rest, beats: kept } : rest) as T;
}

function withVolume<T extends Clip>(clip: T): T {
  if (clip.kind !== 'take' || typeof clip.volume === 'number') return clip;
  return { ...clip, volume: FULL_VOLUME };
}

function legacyAudio(music: LegacyMusic, lengthMs: number): AudioClip[] {
  if (lengthMs <= 0) return [];
  return [
    withFadesFitted({ ...audioClip(LEGACY_MUSIC_ID, music.fileId, music.name, lengthMs, 0), volume: music.volume, fadeOutMs: FADE_MS }),
  ];
}

function savedAudio(items: unknown[]): AudioClip[] {
  return (items as Parameters<typeof savedAudioClip>[0][]).map((item) =>
    withSavedPattern(withBeats(withSavedEqualiser(savedAudioClip(item)))),
  );
}

function savedTracks<T>(saved: unknown, itemsOf: (items: unknown[]) => T[]): { readonly id: string; readonly items: T[] }[] {
  if (!Array.isArray(saved)) return [];
  return (saved as SavedTrack[]).flatMap((track) =>
    track && typeof track.id === 'string' && Array.isArray(track.items) ? [{ id: track.id, items: itemsOf(track.items) }] : [],
  );
}

export function restoredEdit(saved: unknown): Edit | null {
  if (!saved || typeof saved !== 'object') return null;
  const value = saved as Saved;
  if (!Array.isArray(value.clips)) return null;
  const clips = (value.clips as Clip[]).map(restoredPiece);
  const videoLayers: VideoTrack[] = savedTracks(value.videoLayers, (items) => (items as PlacedClip[]).map(restoredPiece));
  const audioLayers: AudioTrack[] = savedTracks(value.audioLayers, savedAudio);
  const pictures = [...clips, ...videoLayers.flatMap((track) => track.items)];
  const seen = Array.isArray(value.seen) ? (value.seen as string[]) : pictures.flatMap((clip) => (!hasTake(clip) ? [] : [clip.takeId]));
  const audio = Array.isArray(value.audio) ? savedAudio(value.audio) : value.music ? legacyAudio(value.music, totalDurationMs(clips)) : [];
  const switchedOff = Array.isArray(value.switchedOff) ? value.switchedOff.filter((id): id is string => typeof id === 'string') : [];
  const transitions = restoredTransitions(value.transitions);
  const shape = restoredShape(value.shape);
  return {
    clips,
    logo: value.logo ?? null,
    audio,
    seen,
    videoLayers,
    audioLayers,
    textTracks: restoredTextTracks(value.textTracks),
    ...(switchedOff.length > 0 ? { switchedOff } : {}),
    ...(transitions.length > 0 ? { transitions } : {}),
    ...(shape ? { shape } : {}),
    ...(restoredEvenLoudness(value.evenLoudness) ? { evenLoudness: true } : {}),
    ...listedEventsOf(value.eventList),
    ...(value.film === undefined ? {} : { film: value.film }),
  };
}
