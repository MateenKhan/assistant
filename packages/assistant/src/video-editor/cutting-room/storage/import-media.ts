import { create } from 'zustand';
import { forgetAwaited, useAwaited } from '../model/awaited-takes';
import { MS_PER_SECOND } from '../model/frames';
import { restoredTakeId } from '../cloud/media-manifest';
import { probePhoto, videoFacts } from './probe-take';
import { keptStore, type TakeKind, type TakeRecord } from './take-store';
import { addTake, nameWithoutType, newTakeId } from './takes';

const DECODE_SAMPLE_RATE = 44_100;

export type ImportedAudio = { readonly fileId: string; readonly name: string; readonly durationMs: number };

type ImportState = { busy: number; problems: readonly string[] };

export const useImport = create<ImportState>(() => ({ busy: 0, problems: [] }));

type MediaKind = TakeKind | 'audio';

const KIND_BY_PREFIX: ReadonlyArray<readonly [string, MediaKind]> = [
  ['video/', 'video'],
  ['image/', 'photo'],
  ['audio/', 'audio'],
];

const KIND_BY_ENDING: ReadonlyArray<readonly [RegExp, MediaKind]> = [
  [/\.(mp4|m4v|mov|webm|mkv)$/i, 'video'],
  [/\.(png|jpe?g|webp|gif|bmp|avif)$/i, 'photo'],
  [/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i, 'audio'],
];

export function mediaKindOf(type: string, name: string): MediaKind | null {
  const byType = KIND_BY_PREFIX.find(([prefix]) => type.startsWith(prefix));
  if (byType) return byType[1];
  return KIND_BY_ENDING.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}

const KIND_WORDS: Readonly<Record<TakeKind, string>> = { video: 'a video', photo: 'a picture' };

function reason(error: unknown): string {
  const words = error instanceof Error && error.message ? error.message : 'the browser could not read it';
  return words.replace(/[.\s]+$/, '');
}

export function audioLength(blob: Blob): Promise<number> {
  const url = URL.createObjectURL(blob);
  const audio = document.createElement('audio');
  audio.preload = 'metadata';
  return new Promise<number>((resolve, reject) => {
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) resolve(audio.duration * MS_PER_SECOND);
      else reject(new Error('it has no length this browser can read'));
    };
    audio.onerror = () => reject(new Error('this browser cannot play this kind of sound file'));
    audio.src = url;
  }).finally(() => {
    audio.removeAttribute('src');
    URL.revokeObjectURL(url);
  });
}

async function decodedLength(blob: Blob): Promise<number> {
  const context = new OfflineAudioContext(1, 1, DECODE_SAMPLE_RATE);
  const buffer = await context.decodeAudioData(await blob.arrayBuffer());
  return buffer.duration * MS_PER_SECOND;
}

async function importAudio(file: File): Promise<ImportedAudio> {
  const durationMs = await audioLength(file).catch((error: unknown) =>
    decodedLength(file).catch(() => {
      throw error;
    }),
  );
  const fileId = `music-${newTakeId()}`;
  await (await keptStore()).putFile({ id: fileId, name: file.name, blob: file });
  return { fileId, name: nameWithoutType(file.name), durationMs };
}

export type PictureMark = (takeId: string) => void;

async function importPicture(file: File, kind: TakeKind, mark?: PictureMark): Promise<void> {
  const bytes = await file.arrayBuffer();
  const blob = new Blob([bytes], { type: file.type });
  const facts = await (kind === 'video' ? videoFacts(bytes, blob, undefined) : probePhoto(blob)).catch((error: unknown) => {
    throw new Error(`this browser cannot open it as ${KIND_WORDS[kind]} (${reason(error)})`);
  });
  if (kind === 'video' && !(facts.durationMs > 0)) throw new Error('it has no length this browser can read');
  const name = nameWithoutType(file.name);
  const awaited = useAwaited.getState().awaited.map((take) => ({ takeId: take.id, name: take.name, kind: take.kind, durationMs: take.durationMs }));
  const id = restoredTakeId(awaited, name, kind, facts.durationMs) ?? newTakeId();
  const record: TakeRecord = { id, name, kind, at: Date.now(), blob, ...facts };
  mark?.(record.id);
  const failure = await addTake(record, bytes);
  forgetAwaited(id);
  if (failure) throw new Error(`the phone would not store it (${reason(failure)}); it lasts until this page is closed`);
}

const UNKNOWN_KIND = 'it is not a video, a picture or a sound file';

async function importOne(file: File, mark?: PictureMark): Promise<ImportedAudio | null> {
  const kind = mediaKindOf(file.type, file.name);
  if (kind === null) throw new Error(UNKNOWN_KIND);
  if (kind === 'audio') return importAudio(file);
  await importPicture(file, kind, mark);
  return null;
}

export async function importMedia(files: readonly File[], mark?: PictureMark): Promise<ImportedAudio[]> {
  useImport.setState((state) => ({ busy: state.busy + files.length, problems: [] }));
  const sounds: ImportedAudio[] = [];
  const problems: string[] = [];
  for (const file of files) {
    try {
      const sound = await importOne(file, mark);
      if (sound) sounds.push(sound);
    } catch (error) {
      problems.push(`"${file.name}" was not added: ${reason(error)}.`);
    } finally {
      useImport.setState((state) => ({ busy: state.busy - 1 }));
    }
  }
  useImport.setState({ problems });
  return sounds;
}

export function clearImportProblems(): void {
  useImport.setState({ problems: [] });
}
