import type { ByteProgress, PartUploadFailure, PartUploadResult } from '../../packages/saving';
import { QUOTA_CODE, SAVING_NEEDS_PLAN } from '../legacy/cutting-room/cloud/cloud-state';
import type { StorageRefusal } from './media-upload-api';

export type ClipRef = { readonly id: string; readonly takeId?: string; readonly mediaId?: string };

export type TakeBytes = { readonly id: string; readonly name: string; readonly kind: 'video' | 'photo'; readonly blob: Blob };

export type ClipFile = {
  readonly takeId: string;
  readonly blob: Blob;
  readonly name: string;
  readonly mime: string;
  readonly sizeBytes: number;
  readonly clipIds: readonly string[];
};

export type ClipUploadPlan = {
  readonly files: readonly ClipFile[];
  readonly totalBytes: number;
  readonly clipsNotOnDevice: number;
};

export type FilmSyncOutcome = 'saved' | 'needs-sign-in' | 'needs-plan' | 'unreachable';

export type CloudSaveOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'film-refused'; readonly outcome: Exclude<FilmSyncOutcome, 'saved'> }
  | { readonly kind: 'needs-plan'; readonly refusal: StorageRefusal }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'cancelled' };

export type ClipStorageReader = {
  readonly lastRefusal: () => StorageRefusal | null;
  readonly storedIds: () => Promise<ReadonlySet<string>>;
};

export type ClipUploader<Storage extends ClipStorageReader> = (
  file: ClipFile,
  storage: Storage,
  onProgress: ByteProgress,
  signal?: AbortSignal,
) => Promise<PartUploadResult>;

export type CloudSaveSteps<Storage extends ClipStorageReader> = {
  readonly saveFilm: () => Promise<FilmSyncOutcome>;
  readonly documentId: () => Promise<string | null>;
  readonly clips: () => readonly ClipRef[];
  readonly takes: () => Promise<readonly TakeBytes[]>;
  readonly storage: (documentId: string) => Storage;
  readonly upload: ClipUploader<Storage>;
  readonly setMediaId: (clipIds: readonly string[], mediaId: string) => void;
};

export const STORAGE_NOT_CONFIGURED = 'STORAGE_NOT_CONFIGURED';
export const NOT_SET_UP_WORDS = 'Cloud storage for clips is not set up yet';
export const RECEIPT_WORDS = 'Cloud storage refused to confirm the upload';
export const NO_DOCUMENT_WORDS = 'The film could not be saved online, so its clips were not sent. Try again in a moment.';

const DOCUMENT_ONLY_TOTAL = 1;
const NAME_MOST_LETTERS = 255;
const FALLBACK_NAME = 'Clip';
const MIME_BY_KIND: Readonly<Record<TakeBytes['kind'], string>> = { video: 'video/mp4', photo: 'image/png' };
const NOTHING_STORED: ReadonlySet<string> = new Set();
const SAVED: CloudSaveOutcome = { kind: 'saved' };
const CANCELLED: CloudSaveOutcome = { kind: 'cancelled' };

const failed = (message: string): CloudSaveOutcome => ({ kind: 'failed', message });
const needsPlan = (refusal: StorageRefusal): CloudSaveOutcome => ({ kind: 'needs-plan', refusal });

const REFUSAL_OUTCOMES: Readonly<Record<string, (refusal: StorageRefusal) => CloudSaveOutcome>> = {
  [STORAGE_NOT_CONFIGURED]: () => failed(NOT_SET_UP_WORDS),
  [QUOTA_CODE]: needsPlan,
  [SAVING_NEEDS_PLAN]: needsPlan,
};

export function refusalOutcome(refusal: StorageRefusal): CloudSaveOutcome {
  const answer = refusal.code === null ? undefined : REFUSAL_OUTCOMES[refusal.code];
  return answer ? answer(refusal) : failed(refusal.message);
}

type FailedUpload = Extract<PartUploadResult, { ok: false }>;

const FAILURE_OUTCOMES: Readonly<Record<PartUploadFailure, (result: FailedUpload, refusal: StorageRefusal | null) => CloudSaveOutcome>> = {
  cancelled: () => CANCELLED,
  'receipt-unreadable': () => failed(RECEIPT_WORDS),
  refused: (result, refusal) => (refusal ? refusalOutcome(refusal) : failed(result.message)),
  expired: (result, refusal) => (refusal ? refusalOutcome(refusal) : failed(result.message)),
  failed: (result, refusal) => (refusal ? refusalOutcome(refusal) : failed(result.message)),
};

function nameOf(take: TakeBytes): string {
  const trimmed = take.name.trim();
  return trimmed === '' ? FALLBACK_NAME : [...trimmed].slice(0, NAME_MOST_LETTERS).join('');
}

const needsUpload = (clip: ClipRef, stored: ReadonlySet<string>): boolean =>
  clip.takeId !== undefined && (clip.mediaId === undefined || !stored.has(clip.mediaId));

export function planClipUploads(
  clips: readonly ClipRef[],
  takes: readonly TakeBytes[],
  stored: ReadonlySet<string> = NOTHING_STORED,
): ClipUploadPlan {
  const takeById = new Map(takes.map((take) => [take.id, take]));
  const clipIdsByTake = new Map<string, string[]>();
  let clipsNotOnDevice = 0;
  for (const clip of clips) {
    if (!needsUpload(clip, stored) || clip.takeId === undefined) continue;
    const take = takeById.get(clip.takeId);
    if (!take || take.blob.size === 0) {
      clipsNotOnDevice += 1;
      continue;
    }
    const ids = clipIdsByTake.get(clip.takeId);
    if (ids) ids.push(clip.id);
    else clipIdsByTake.set(clip.takeId, [clip.id]);
  }
  const files: ClipFile[] = [];
  let totalBytes = 0;
  for (const [takeId, clipIds] of clipIdsByTake) {
    const take = takeById.get(takeId);
    if (!take) continue;
    const sizeBytes = take.blob.size;
    files.push({ takeId, blob: take.blob, name: nameOf(take), mime: take.blob.type || MIME_BY_KIND[take.kind], sizeBytes, clipIds });
    totalBytes += sizeBytes;
  }
  return { files, totalBytes, clipsNotOnDevice };
}

export type ClipRunResult = { readonly outcome: CloudSaveOutcome; readonly filesDone: number };

export async function runClipUploads<Storage extends ClipStorageReader>(
  plan: ClipUploadPlan,
  storage: Storage,
  steps: Pick<CloudSaveSteps<Storage>, 'upload' | 'setMediaId'>,
  progress: ByteProgress,
  signal?: AbortSignal,
): Promise<ClipRunResult> {
  let doneBytes = 0;
  let reportedBytes = 0;
  let filesDone = 0;
  const report = (sentBytes: number) => {
    if (sentBytes <= reportedBytes) return;
    reportedBytes = Math.min(sentBytes, plan.totalBytes);
    progress(reportedBytes, plan.totalBytes);
  };
  for (const file of plan.files) {
    if (signal?.aborted) return { outcome: CANCELLED, filesDone };
    const result = await steps.upload(file, storage, (sentBytes) => report(doneBytes + Math.min(sentBytes, file.sizeBytes)), signal);
    if (!result.ok) {
      const outcome = signal?.aborted ? CANCELLED : FAILURE_OUTCOMES[result.reason](result, storage.lastRefusal());
      return { outcome, filesDone };
    }
    steps.setMediaId(file.clipIds, result.mediaId);
    filesDone += 1;
    doneBytes += file.sizeBytes;
    report(doneBytes);
  }
  return { outcome: SAVED, filesDone };
}

function filmOutcome(outcome: FilmSyncOutcome): CloudSaveOutcome {
  return outcome === 'saved' ? SAVED : { kind: 'film-refused', outcome };
}

async function storedOf(storage: ClipStorageReader, clips: readonly ClipRef[]): Promise<ReadonlySet<string> | CloudSaveOutcome> {
  if (!clips.some((clip) => clip.takeId !== undefined && clip.mediaId !== undefined)) return NOTHING_STORED;
  try {
    return await storage.storedIds();
  } catch (error) {
    const refusal = storage.lastRefusal();
    if (refusal) return refusalOutcome(refusal);
    return failed(error instanceof Error ? error.message : String(error));
  }
}

const isOutcome = (value: ReadonlySet<string> | CloudSaveOutcome): value is CloudSaveOutcome => 'kind' in value;

export async function saveFilmWithClips<Storage extends ClipStorageReader>(
  steps: CloudSaveSteps<Storage>,
  progress: ByteProgress,
  signal?: AbortSignal,
): Promise<CloudSaveOutcome> {
  progress(0, DOCUMENT_ONLY_TOTAL);
  const first = await steps.saveFilm();
  if (first !== 'saved') return filmOutcome(first);
  if (signal?.aborted) return CANCELLED;
  const clips = steps.clips();
  if (!clips.some((clip) => clip.takeId !== undefined)) {
    progress(DOCUMENT_ONLY_TOTAL, DOCUMENT_ONLY_TOTAL);
    return SAVED;
  }
  const documentId = await steps.documentId();
  if (documentId === null) return failed(NO_DOCUMENT_WORDS);
  const storage = steps.storage(documentId);
  const stored = await storedOf(storage, clips);
  if (isOutcome(stored)) return stored;
  const plan = planClipUploads(clips, await steps.takes(), stored);
  if (plan.files.length === 0) {
    progress(DOCUMENT_ONLY_TOTAL, DOCUMENT_ONLY_TOTAL);
    return SAVED;
  }
  progress(0, plan.totalBytes);
  const run = await runClipUploads(plan, storage, steps, progress, signal);
  if (run.filesDone === 0) return run.outcome;
  const second = await steps.saveFilm();
  if (run.outcome.kind !== 'saved') return run.outcome;
  return filmOutcome(second);
}
