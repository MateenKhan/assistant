import { restoredEdit } from '../legacy/cutting-room/model/restore';
import type { AudioClip } from '../legacy/cutting-room/model/timeline';
import { useAnimateAudio } from '../rows/audio-store';
import { useSoundSettings } from './sound-settings';
import { readVolumeLine, type VolumeLine } from './volume-line';

export type SavedSound = {
  readonly clips: readonly AudioClip[];
  readonly noise: Readonly<Record<string, number>>;
  readonly evenLoudness: boolean;
  readonly lines?: Readonly<Record<string, VolumeLine>>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function noiseOf(raw: unknown, ids: ReadonlySet<string>): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(raw)) return out;
  for (const [id, value] of Object.entries(raw)) if (ids.has(id) && typeof value === 'number' && value >= 0 && value <= 1) out[id] = value;
  return out;
}

function linesOf(raw: unknown, ids: ReadonlySet<string>): Record<string, VolumeLine> {
  const out: Record<string, VolumeLine> = {};
  if (!isRecord(raw)) return out;
  for (const [id, value] of Object.entries(raw)) {
    const line = readVolumeLine(value);
    if (ids.has(id) && line) out[id] = line;
  }
  return out;
}

export function savedSound(): SavedSound {
  return {
    clips: useAnimateAudio.getState().clips,
    noise: useSoundSettings.getState().noise,
    evenLoudness: useSoundSettings.getState().evenLoudness,
    lines: useSoundSettings.getState().lines ?? {},
  };
}

export function parsedSound(raw: unknown): SavedSound | null {
  if (!isRecord(raw) || !Array.isArray(raw.clips)) return null;
  const edit = restoredEdit({ clips: [], audio: raw.clips });
  if (!edit) return null;
  const ids = new Set(edit.audio.map((clip) => clip.id));
  return {
    clips: edit.audio,
    noise: noiseOf(raw.noise, ids),
    evenLoudness: raw.evenLoudness === true,
    lines: linesOf(raw.lines, ids),
  };
}

export function applySound(sound: SavedSound): void {
  const sounds = new Map(
    sound.clips
      .filter((clip) => !clip.beatmaker)
      .map((clip) => [clip.fileId, { fileId: clip.fileId, name: clip.name, durationMs: clip.sourceMs }]),
  );
  useAnimateAudio.setState({
    clips: sound.clips,
    sounds: [...sounds.values()],
    selectedId: null,
  });
  useSoundSettings.setState({
    noise: sound.noise,
    evenLoudness: sound.evenLoudness,
    lines: sound.lines ?? {},
  });
}
