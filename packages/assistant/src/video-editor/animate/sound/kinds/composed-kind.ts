import {
  type ComposerTrack,
  changeTrack,
  clearSelectedTrack,
  fadeInOf,
  fadeMostMs,
  fadeOutOf,
  MAX_TRACK_VOLUME,
  pasteTrackAt,
  patchComposerUi,
  removeTrack,
  removeTrackAndPick,
  setTrackFade,
  splitTrack,
  trimGripOf,
  useComposer,
  useComposerUi,
} from '../../../packages/composer';
import type { Equaliser } from '../../legacy/cutting-room/equaliser/equaliser';
import type { SoundPieceKind } from '../sound-piece-kinds';
import { setNoise } from '../sound-settings';
import { ComposedPieceBars } from './ComposedPieceBars';

export const COMPOSED_KIND_NAME = 'composed';

function trackOf(id: string): ComposerTrack | null {
  return useComposer.getState().tracks.find((track) => track.id === id) ?? null;
}

function subscribeBoth(listener: () => void): () => void {
  const offTracks = useComposer.subscribe(listener);
  const offUi = useComposerUi.subscribe(listener);
  return () => {
    offTracks();
    offUi();
  };
}

export const COMPOSED_KIND: SoundPieceKind<ComposerTrack> = {
  name: COMPOSED_KIND_NAME,
  subscribe: subscribeBoth,
  selectedId: () => {
    const id = useComposerUi.getState().selectedTrackId;
    return id !== null && trackOf(id) ? id : null;
  },
  select: (id) => patchComposerUi({ selectedTrackId: id }),
  clear: clearSelectedTrack,
  recordOf: trackOf,
  factsOf: (track) => ({
    id: track.id,
    name: track.name,
    startMs: track.startMs,
    lengthMs: track.lengthMs,
    volume: track.volume,
    volumeMost: MAX_TRACK_VOLUME,
    fadeInMs: fadeInOf(track),
    fadeOutMs: fadeOutOf(track),
    fadeMostMs: fadeMostMs(track.lengthMs),
    equaliser: track.equaliser as Equaliser | undefined,
    muted: track.muted,
    solo: track.solo,
  }),
  features: {
    volume: (id, volume) => changeTrack(id, (track) => ({ ...track, volume })),
    fades: setTrackFade,
    trimStart: (id) => trimGripOf(id, 'start'),
    trimEnd: (id) => trimGripOf(id, 'end'),
    equaliser: (id, equaliser) => changeTrack(id, (track) => ({ ...track, equaliser })),
    noise: setNoise,
    split: (id, atMs) => splitTrack(id, atMs),
    mute: (id, muted) => changeTrack(id, (track) => ({ ...track, muted })),
    solo: (id, solo) => changeTrack(id, (track) => ({ ...track, solo })),
    remove: removeTrack,
    clipboard: {
      copy: trackOf,
      paste: (payload, atMs) => pasteTrackAt(payload as ComposerTrack, atMs),
      remove: removeTrackAndPick,
    },
    bars: ComposedPieceBars,
  },
};
