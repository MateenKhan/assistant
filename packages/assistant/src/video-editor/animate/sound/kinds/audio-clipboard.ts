import { type AudioClip, audioDurationMs, type Edge, trimAudioBy } from '../../legacy/cutting-room/model/timeline';
import { changeAudioClip, removeAudioClip, useAnimateAudio } from '../../rows/audio-store';
import { assignClip, trackOfClip, useTracks } from '../../tracks/track-store';
import type { ClipboardHandler, TrimGrip } from '../sound-piece-kinds';

type CopiedAudio = { readonly clip: AudioClip; readonly trackId: string };

let pasteNumber = 0;

function clipOf(id: string): AudioClip | null {
  return useAnimateAudio.getState().clips.find((clip) => clip.id === id) ?? null;
}

function pastedId(): string {
  pasteNumber += 1;
  return `animate-audio-paste-${Date.now().toString(36)}-${pasteNumber}`;
}

export const AUDIO_CLIPBOARD: ClipboardHandler = {
  copy: (id) => {
    const clip = clipOf(id);
    return clip ? { clip, trackId: trackOfClip(useTracks.getState(), 'audio', clip.id) } : null;
  },
  paste: (payload, atMs) => {
    const { clip: copiedClip, trackId } = payload as CopiedAudio;
    const clip: AudioClip = { ...copiedClip, id: pastedId(), startMs: Math.max(0, atMs) };
    useAnimateAudio.setState((state) => ({ clips: [...state.clips, clip], selectedId: clip.id }));
    assignClip(clip.id, trackId);
    return clip.id;
  },
  remove: removeAudioClip,
};

function audioGrip(edge: Edge) {
  return (id: string): TrimGrip | null => {
    const clip = clipOf(id);
    if (!clip) return null;
    return {
      startMs: clip.startMs,
      lengthMs: audioDurationMs(clip),
      trimBy: (deltaMs) => changeAudioClip(id, () => trimAudioBy(clip, edge, deltaMs)),
    };
  };
}

export const AUDIO_TRIM_START = audioGrip('start');
export const AUDIO_TRIM_END = audioGrip('end');
