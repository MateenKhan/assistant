import { applyMusic, currentMusic, parsedMusic } from './composer-file';

export const MUSIC_FILE_KIND = 'music';
export const MUSIC_FILE_EXTENSION = '.zelva';
export const MUSIC_FILE_NAME = `composed-music${MUSIC_FILE_EXTENSION}`;
export const EMPTY_MUSIC_FILE = 'That file is empty.';
export const NOT_A_MUSIC_FILE = 'That file cannot be opened: it is not a Zelva music file. Choose a music file that ends in .zelva.';
export const DAMAGED_MUSIC_FILE = 'That music file cannot be opened: something in it is damaged. Ask for a fresh export.';

const FILE_TYPE = 'application/json';

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function musicFileText(): string | null {
  const music = currentMusic();
  return music ? JSON.stringify({ kind: MUSIC_FILE_KIND, ...music }) : null;
}

export function musicFileBlob(): Blob | null {
  const text = musicFileText();
  return text === null ? null : new Blob([text], { type: FILE_TYPE });
}

export function openMusicText(text: string): string | null {
  if (text.trim() === '') return EMPTY_MUSIC_FILE;
  const raw = parsedJson(text);
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== MUSIC_FILE_KIND) return NOT_A_MUSIC_FILE;
  if (!parsedMusic(raw)) return DAMAGED_MUSIC_FILE;
  applyMusic(raw);
  return null;
}
