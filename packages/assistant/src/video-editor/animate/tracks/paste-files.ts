import { addTextAt, applyTextFilm, currentTextFilm, textKit } from '../../packages/text';
import { findPiece } from './text-pieces';
import { dropFiles, type FileFamily, familyOf, placeInto } from './track-sources';
import { addTrackBelow, lastTrackOf, type TrackKind } from './track-store';

export type PasteFamily = FileFamily | 'words';

export const EVERY_PASTE_FAMILY: readonly PasteFamily[] = ['picture', 'sound', 'words'];

const FAMILY_HOME: Readonly<Record<FileFamily, TrackKind>> = { picture: 'video', sound: 'audio' };

const EXTENSION_TYPES: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
};

export function namedFile(blob: Blob, index: number): File {
  const ending = EXTENSION_TYPES[blob.type] ?? 'bin';
  return new File([blob], `pasted-${index + 1}.${ending}`, { type: blob.type });
}

export function pastableFiles(files: readonly File[], takes: readonly PasteFamily[] = EVERY_PASTE_FAMILY): File[] {
  return files.filter((file) => {
    const family = familyOf(file.type, file.name);
    return family !== null && takes.includes(family);
  });
}

export function pastableWords(words: string, takes: readonly PasteFamily[] = EVERY_PASTE_FAMILY): boolean {
  return words.trim() !== '' && takes.includes('words');
}

export async function pasteFiles(files: readonly File[], atS: number): Promise<void> {
  for (const family of ['picture', 'sound'] as const) {
    const fitting = files.filter((file) => familyOf(file.type, file.name) === family);
    if (fitting.length === 0) continue;
    const kind = FAMILY_HOME[family];
    const trackId = addTrackBelow(kind, lastTrackOf(kind));
    await dropFiles(kind, trackId, fitting, atS);
  }
}

export function pasteWords(words: string, atS: number): void {
  const trackId = addTrackBelow('text', lastTrackOf('text'));
  void placeInto('text', trackId, () => {
    const id = addTextAt(atS);
    if (!id) return;
    const film = currentTextFilm();
    const piece = findPiece(film, id);
    if (piece) applyTextFilm(textKit().setTextContent(film, id, { ...piece.content, words }));
  });
}
