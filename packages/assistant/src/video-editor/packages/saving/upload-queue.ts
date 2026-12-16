export type UploadStatus = 'waiting' | 'sending' | 'done' | 'failed' | 'cancelled';

export type Upload = {
  readonly id: string;
  readonly name: string;
  readonly sentBytes: number;
  readonly totalBytes: number;
  readonly status: UploadStatus;
  readonly message: string | null;
};

export type UploadQueue = { readonly uploads: readonly Upload[]; readonly percent: number };

export type UploadEvent =
  | { readonly type: 'add'; readonly id: string; readonly name: string }
  | { readonly type: 'progress'; readonly id: string; readonly sentBytes: number; readonly totalBytes: number }
  | { readonly type: 'done'; readonly id: string }
  | { readonly type: 'fail'; readonly id: string; readonly message: string }
  | { readonly type: 'retry'; readonly id: string }
  | { readonly type: 'cancel'; readonly id: string };

export const EMPTY_UPLOADS: UploadQueue = { uploads: [], percent: 0 };

const WHOLE_PERCENT = 100;
const LAST_UNFINISHED_PERCENT = 99;

const counted = (upload: Upload): boolean => upload.status !== 'cancelled';

const running = (upload: Upload): boolean => upload.status === 'waiting' || upload.status === 'sending';

export function batchFinished(queue: UploadQueue): boolean {
  return queue.uploads.filter(counted).every((upload) => upload.status === 'done');
}

export function keepPageOpen(queue: UploadQueue): boolean {
  return queue.uploads.some((upload) => upload.status === 'sending');
}

export function failedUploads(queue: UploadQueue): readonly Upload[] {
  return queue.uploads.filter((upload) => upload.status === 'failed');
}

const sizeUnknown = (upload: Upload): boolean => upload.status !== 'done' && upload.totalBytes === 0;

function measuredPercent(uploads: readonly Upload[]): number | null {
  const live = uploads.filter(counted);
  if (live.length === 0) return 0;
  if (live.every((upload) => upload.status === 'done')) return WHOLE_PERCENT;
  if (live.some(sizeUnknown)) return null;
  let sent = 0;
  let total = 0;
  let done = 0;
  for (const upload of live) {
    const size = upload.status === 'done' ? Math.max(upload.totalBytes, upload.sentBytes) : upload.totalBytes;
    total += size;
    sent += upload.status === 'done' ? size : Math.min(upload.sentBytes, size);
    if (upload.status === 'done') done += 1;
  }
  const fraction = total > 0 ? sent / total : done / live.length;
  return Math.min(LAST_UNFINISHED_PERCENT, Math.floor(fraction * WHOLE_PERCENT));
}

function percentAfter(before: number, measured: number | null, freshBatch: boolean): number {
  if (measured === null) return freshBatch ? 0 : before;
  return freshBatch ? measured : Math.max(before, measured);
}

function changed(uploads: readonly Upload[], id: string, change: (upload: Upload) => Upload): readonly Upload[] {
  return uploads.map((upload) => (upload.id === id ? change(upload) : upload));
}

function nextUploads(queue: UploadQueue, event: UploadEvent): readonly Upload[] {
  switch (event.type) {
    case 'add': {
      const kept = batchFinished(queue) ? [] : queue.uploads.filter((upload) => upload.id !== event.id);
      return [...kept, { id: event.id, name: event.name, sentBytes: 0, totalBytes: 0, status: 'waiting', message: null }];
    }
    case 'progress':
      return changed(queue.uploads, event.id, (upload) =>
        running(upload)
          ? { ...upload, status: 'sending', sentBytes: Math.max(upload.sentBytes, event.sentBytes), totalBytes: event.totalBytes }
          : upload,
      );
    case 'done':
      return changed(queue.uploads, event.id, (upload) =>
        running(upload) ? { ...upload, status: 'done', sentBytes: Math.max(upload.sentBytes, upload.totalBytes) } : upload,
      );
    case 'fail':
      return changed(queue.uploads, event.id, (upload) =>
        running(upload) ? { ...upload, status: 'failed', message: event.message } : upload,
      );
    case 'retry':
      return changed(queue.uploads, event.id, (upload) =>
        upload.status === 'failed' ? { ...upload, status: 'waiting', message: null } : upload,
      );
    case 'cancel':
      return changed(queue.uploads, event.id, (upload) => (upload.status === 'done' ? upload : { ...upload, status: 'cancelled' }));
  }
}

export function uploadStep(queue: UploadQueue, event: UploadEvent): UploadQueue {
  const freshBatch = event.type === 'add' && batchFinished(queue);
  const uploads = nextUploads(queue, event);
  return { uploads, percent: percentAfter(queue.percent, measuredPercent(uploads), freshBatch) };
}
