import { keyOf } from './storage-keys';
export type NoteStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const NOTE_PREFIX = 'unsaved-';

function noteKey(key: string): string {
  return keyOf(`${NOTE_PREFIX}${key}`);
}

export function pageNotes(): NoteStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function holdUnsaved(notes: NoteStorage | null, key: string, value: unknown): boolean {
  if (!notes) return false;
  try {
    notes.setItem(noteKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function unsavedState(notes: NoteStorage | null, key: string): unknown {
  if (!notes) return undefined;
  try {
    const text = notes.getItem(noteKey(key));
    return text === null ? undefined : (JSON.parse(text) as unknown);
  } catch {
    return undefined;
  }
}

export function dropUnsaved(notes: NoteStorage | null, key: string): boolean {
  if (!notes) return false;
  try {
    notes.removeItem(noteKey(key));
    return true;
  } catch {
    return false;
  }
}

export function newestKept(unsaved: unknown, stored: unknown): unknown {
  return unsaved === undefined ? stored : unsaved;
}
