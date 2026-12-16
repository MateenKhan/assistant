import { create } from 'zustand';
import { editorHost } from '../host/current';
import type { DownloadExtras } from '../host/takes';
import { FILM_NAME_PREFIX } from '../export/film-job';
import { forgetAwaited } from '../model/awaited-takes';
import { loadMediaKit, MediaKitMissing } from '../export/load-media-kit';
import { freeMediaLink, makeMediaLink } from './media-links';
import { probePhoto, videoFacts } from './probe-take';
import { keptStore, type TakeKind, type TakeRecord } from './take-store';

export type Take = TakeRecord & { readonly thumbUrl: string | null };

type TakesState = {
  takes: readonly Take[];
  loaded: boolean;
  lasting: boolean;
  failure: string | null;
};

export const useTakes = create<TakesState>(() => ({ takes: [], loaded: false, lasting: true, failure: null }));

const PHOTO_TYPE = 'image/png';
const VIDEO_PREFIX = 'video/';

export function takeKindOf(blob: Blob, name: string): TakeKind | null {
  if (blob.type === PHOTO_TYPE || name.endsWith('.png')) return 'photo';
  if (blob.type.startsWith(VIDEO_PREFIX) || name.endsWith('.webm') || name.endsWith('.mp4')) return 'video';
  return null;
}

function withUrl(record: TakeRecord): Take {
  return { ...record, thumbUrl: record.thumb ? makeMediaLink(record.thumb) : null };
}

function newId(): string {
  return `take-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function plainName(name: string): string {
  return name.replace(/\.[a-z0-9]+$/i, '');
}

const KIND_WORD: Readonly<Record<TakeKind, string>> = { photo: 'picture', video: 'video' };

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function keepFailure(name: string, kind: TakeKind, error: unknown): string {
  const take = `The take "${plainName(name)}" could not be kept`;
  if (error instanceof MediaKitMissing)
    return `${take}: a newer version of the app came out while this page was open. Your ${KIND_WORD[kind]} was still downloaded. Reload the page to keep your next take.`;
  return `${take}: ${reason(error)}`;
}

function unreadableFailure(name: string, kind: TakeKind, error: unknown): string {
  return `The take "${plainName(name)}" could not be kept: the browser would not hand the ${KIND_WORD[kind]} back to this page (${reason(error)}). It was still downloaded. Record it again to edit it here.`;
}

function unstoredFailure(name: string, kind: TakeKind, error: unknown): string {
  return `The take "${plainName(name)}" is kept only until this page is closed: the browser would not store the ${KIND_WORD[kind]} (${reason(error)}). It was downloaded too. Free some space on the phone, or leave private browsing, to keep takes after a reload.`;
}

async function readBytes(blob: Blob, extras: DownloadExtras): Promise<{ bytes: ArrayBuffer; kept: Blob }> {
  if (extras.bytes) return { bytes: extras.bytes, kept: blob };
  const bytes = await blob.arrayBuffer();
  return { bytes, kept: new Blob([bytes], { type: blob.type }) };
}

export async function keepTake(blob: Blob, name: string, extras: DownloadExtras = {}): Promise<void> {
  const kind = takeKindOf(blob, name);
  if (kind === null || name.startsWith(FILM_NAME_PREFIX)) return;
  let read: { bytes: ArrayBuffer; kept: Blob };
  try {
    read = await readBytes(blob, extras);
  } catch (error) {
    useTakes.setState({ failure: unreadableFailure(name, kind, error) });
    return;
  }
  let record: TakeRecord;
  try {
    const facts = kind === 'video' ? await videoFacts(read.bytes, read.kept, extras.measured) : await probePhoto(read.kept);
    record = { id: newId(), name: plainName(name), kind, at: Date.now(), blob: read.kept, ...facts };
  } catch (error) {
    useTakes.setState({ failure: keepFailure(name, kind, error) });
    return;
  }
  const failure = await addTake(record, read.bytes);
  if (failure) useTakes.setState({ failure: unstoredFailure(name, kind, failure) });
}

export async function addTake(record: TakeRecord, bytes: ArrayBuffer): Promise<unknown> {
  const store = await keptStore();
  const failure = await store.putTake(record, bytes).then(
    () => null,
    (error: unknown) => error ?? new Error('unknown'),
  );
  useTakes.setState((state) => ({ takes: [...state.takes, withUrl(record)], lasting: store.lasting }));
  return failure;
}

export function newTakeId(): string {
  return newId();
}

export function nameWithoutType(name: string): string {
  return plainName(name);
}

export async function loadTakes(): Promise<void> {
  if (useTakes.getState().loaded) return;
  const store = await keptStore();
  const records = await store.takes().catch(() => []);
  records.sort((a, b) => a.at - b.at);
  useTakes.setState((state) => {
    const fresh = state.takes.filter((take) => !records.some((record) => record.id === take.id));
    return { takes: [...records.map(withUrl), ...fresh], loaded: true, lasting: store.lasting };
  });
}

export async function deleteTake(id: string): Promise<void> {
  const store = await keptStore();
  await store.deleteTake(id);
  forgetAwaited(id);
  const gone = useTakes.getState().takes.find((take) => take.id === id);
  if (gone?.thumbUrl) freeMediaLink(gone.thumbUrl);
  useTakes.setState((state) => ({ takes: state.takes.filter((take) => take.id !== id) }));
}

export function forgetTakes(): void {
  useTakes.setState({ takes: [], loaded: false });
}

let listening = false;

export function keepTakes(): void {
  if (listening) return;
  listening = true;
  loadMediaKit().catch(() => undefined);
  void loadTakes();
  editorHost().takes?.listen((blob, name, extras) => void keepTake(blob, name, extras));
}
