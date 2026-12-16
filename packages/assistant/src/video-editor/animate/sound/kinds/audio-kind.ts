import { type AudioClip, audioDurationMs, fadeLimitMs } from '../../legacy/cutting-room/model/timeline';
import {
  changeAudioClip,
  removeAudioClip,
  selectAudioClip,
  selectedAudioClip,
  useAnimateAudio,
  withFadeIn,
  withFadeOut,
} from '../../rows/audio-store';
import type { SoundPieceKind } from '../sound-piece-kinds';
import { editVolumeLine, setNoise } from '../sound-settings';
import { AudioPieceBars } from './AudioPieceBars';
import { AUDIO_CLIPBOARD, AUDIO_TRIM_END, AUDIO_TRIM_START } from './audio-clipboard';
import { splitAudioClip } from './audio-split';

export const AUDIO_KIND_NAME = 'audio';
export const AUDIO_MOST_VOLUME = 10;

function clipOf(id: string): AudioClip | null {
  return useAnimateAudio.getState().clips.find((clip) => clip.id === id) ?? null;
}

export const AUDIO_KIND: SoundPieceKind<AudioClip> = {
  name: AUDIO_KIND_NAME,
  subscribe: (listener) => useAnimateAudio.subscribe(listener),
  selectedId: () => {
    const { clips, selectedId } = useAnimateAudio.getState();
    return clips.some((clip) => clip.id === selectedId) ? selectedId : null;
  },
  fallbackId: () => selectedAudioClip(useAnimateAudio.getState())?.id ?? null,
  select: (id) => selectAudioClip(id),
  clear: () => selectAudioClip(null),
  recordOf: clipOf,
  factsOf: (clip) => ({
    id: clip.id,
    name: clip.name,
    startMs: clip.startMs,
    lengthMs: audioDurationMs(clip),
    volume: clip.volume,
    volumeMost: AUDIO_MOST_VOLUME,
    fadeInMs: clip.fadeInMs,
    fadeOutMs: clip.fadeOutMs,
    fadeMostMs: fadeLimitMs(clip),
    equaliser: clip.equaliser,
  }),
  features: {
    volume: (id, volume) => changeAudioClip(id, (clip) => ({ ...clip, volume })),
    volumeLine: editVolumeLine,
    fades: (id, edge, fadeMs) => changeAudioClip(id, (clip) => (edge === 'in' ? withFadeIn(clip, fadeMs) : withFadeOut(clip, fadeMs))),
    equaliser: (id, equaliser) => changeAudioClip(id, (clip) => ({ ...clip, equaliser })),
    noise: setNoise,
    silences: true,
    drums: true,
    punch: true,
    split: splitAudioClip,
    remove: removeAudioClip,
    bars: AudioPieceBars,
    clipboard: AUDIO_CLIPBOARD,
    trimStart: AUDIO_TRIM_START,
    trimEnd: AUDIO_TRIM_END,
  },
};
