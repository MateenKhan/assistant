import { type PlannedPart, partsStillToSend, planParts } from './part-plan';
import type { PartPutAnswer, PartTransport } from './part-transport';

export type UploadStartRequest = {
  readonly name: string;
  readonly mime: string;
  readonly sizeBytes: number;
  readonly sha256?: string;
};

export type UploadStartAnswer =
  | { readonly uploadNeeded: false; readonly mediaId: string }
  | {
      readonly uploadNeeded: true;
      readonly mediaId: string;
      readonly uploadId: string;
      readonly partSizeBytes: number;
      readonly partCount: number;
    };

export type PartLink = {
  readonly partNumber: number;
  readonly url: string;
  readonly sizeBytes: number;
  readonly expiresAt: string | number;
};

export type PartReceipt = { readonly partNumber: number; readonly etag: string };

export type PartStorage = {
  readonly start: (request: UploadStartRequest) => Promise<UploadStartAnswer>;
  readonly partLinks: (uploadId: string, partNumbers: readonly number[]) => Promise<readonly PartLink[]>;
  readonly complete: (uploadId: string, receipts: readonly PartReceipt[]) => Promise<void>;
  readonly abort: (uploadId: string) => Promise<void>;
};

export type PartUploadLimits = {
  readonly partsInFlight: number;
  readonly attemptsPerPart: number;
  readonly firstRetryWaitMs: number;
  readonly retryWaitGrowth: number;
  readonly linkRenewalsPerPart: number;
  readonly linkExpiryMarginMs: number;
};

export type PartUploadFailure = 'cancelled' | 'receipt-unreadable' | 'expired' | 'refused' | 'failed';

export type PartUploadDetail = { readonly partNumber: number | null; readonly status: number | null };

export type PartUploadResult =
  | { readonly ok: true; readonly mediaId: string }
  | { readonly ok: false; readonly reason: PartUploadFailure; readonly message: string; readonly detail: PartUploadDetail };

export type PartUploadRequest = {
  readonly blob: Blob;
  readonly name: string;
  readonly mime: string;
  readonly sha256?: string;
  readonly storage: PartStorage;
  readonly transport: PartTransport;
  readonly onProgress?: (sentBytes: number, totalBytes: number) => void;
  readonly signal?: AbortSignal;
  readonly limits?: Partial<PartUploadLimits>;
  readonly wait?: (waitMs: number, signal: AbortSignal) => Promise<void>;
  readonly now?: () => number;
};

const PARTS_IN_FLIGHT = 3;
const ATTEMPTS_PER_PART = 4;
const FIRST_RETRY_WAIT_MS = 1000;
const RETRY_WAIT_GROWTH = 2;
const LINK_RENEWALS_PER_PART = 2;
const LINK_EXPIRY_MARGIN_MS = 30_000;
const LINKS_PER_REQUEST_MAX = 100;
const HTTP_FORBIDDEN = 403;
const HTTP_SUCCESS_FIRST = 200;
const HTTP_SUCCESS_LAST = 299;
const NO_DETAIL: PartUploadDetail = { partNumber: null, status: null };

export const PART_UPLOAD_LIMITS: PartUploadLimits = {
  partsInFlight: PARTS_IN_FLIGHT,
  attemptsPerPart: ATTEMPTS_PER_PART,
  firstRetryWaitMs: FIRST_RETRY_WAIT_MS,
  retryWaitGrowth: RETRY_WAIT_GROWTH,
  linkRenewalsPerPart: LINK_RENEWALS_PER_PART,
  linkExpiryMarginMs: LINK_EXPIRY_MARGIN_MS,
};

class UploadEnded extends Error {
  constructor(
    readonly reason: PartUploadFailure,
    message: string,
    readonly detail: PartUploadDetail = NO_DETAIL,
  ) {
    super(message);
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const succeeded = (status: number): boolean => status >= HTTP_SUCCESS_FIRST && status <= HTTP_SUCCESS_LAST;

function pause(waitMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, waitMs);
    signal.addEventListener('abort', finish, { once: true });
  });
}

function failure(error: unknown, cancelled: boolean): PartUploadResult {
  if (cancelled) return { ok: false, reason: 'cancelled', message: 'The upload was cancelled', detail: NO_DETAIL };
  if (error instanceof UploadEnded) return { ok: false, reason: error.reason, message: error.message, detail: error.detail };
  return { ok: false, reason: 'failed', message: messageOf(error), detail: NO_DETAIL };
}

type Run = {
  readonly request: PartUploadRequest;
  readonly limits: PartUploadLimits;
  readonly uploadId: string;
  readonly parts: readonly PlannedPart[];
  readonly stop: AbortController;
};

function sendAllParts(run: Run): Promise<readonly PartReceipt[]> {
  const { request, limits, uploadId, parts, stop } = run;
  const totalBytes = request.blob.size;
  const now = request.now ?? Date.now;
  const wait = request.wait ?? pause;
  const waiting = [...parts];
  const receipts = new Map<number, string>();
  const busy = new Set<number>();
  const movingBytes = new Map<number, number>();
  const links = new Map<number, PartLink>();
  let confirmedBytes = 0;
  let reportedBytes = 0;
  let renewing: Promise<void> | null = null;
  let firstEnd: unknown = null;

  const stopped = (): UploadEnded => new UploadEnded('cancelled', 'The upload was stopped');

  function report(): void {
    let sent = confirmedBytes;
    for (const bytes of movingBytes.values()) sent += bytes;
    if (sent <= reportedBytes) return;
    reportedBytes = sent;
    request.onProgress?.(reportedBytes, totalBytes);
  }

  function usable(partNumber: number): PartLink | null {
    const link = links.get(partNumber);
    if (!link) return null;
    return new Date(link.expiresAt).getTime() - limits.linkExpiryMarginMs > now() ? link : null;
  }

  async function renew(partNumber: number): Promise<void> {
    const taken = new Set([...receipts.keys(), ...busy]);
    taken.delete(partNumber);
    const others = partsStillToSend(parts, taken).filter((each) => each !== partNumber && !usable(each));
    const wanted = [partNumber, ...others].slice(0, LINKS_PER_REQUEST_MAX);
    let fresh: readonly PartLink[];
    try {
      fresh = await request.storage.partLinks(uploadId, wanted);
    } catch (error) {
      throw new UploadEnded('failed', `Storage gave no links for the parts: ${messageOf(error)}`, { partNumber, status: null });
    }
    for (const link of fresh) links.set(link.partNumber, link);
  }

  async function linkFor(partNumber: number): Promise<PartLink> {
    const cached = usable(partNumber);
    if (cached) return cached;
    if (renewing) await renewing;
    const shared = usable(partNumber);
    if (shared) return shared;
    renewing ??= renew(partNumber).finally(() => {
      renewing = null;
    });
    await renewing;
    const fresh = usable(partNumber);
    if (fresh) return fresh;
    throw new UploadEnded('expired', `Storage gave no live link for part ${partNumber}`, { partNumber, status: null });
  }

  async function put(part: PlannedPart, link: PartLink): Promise<PartPutAnswer | Error> {
    const body = request.blob.slice(part.startByte, part.endByte);
    const onBytes = (sentBytes: number) => {
      movingBytes.set(part.partNumber, Math.min(sentBytes, part.sizeBytes));
      report();
    };
    try {
      return await request.transport.putPart(link.url, body, onBytes, stop.signal);
    } catch (error) {
      return error instanceof Error ? error : new Error(messageOf(error));
    } finally {
      movingBytes.delete(part.partNumber);
    }
  }

  async function sendPart(part: PlannedPart): Promise<void> {
    const { partNumber } = part;
    let failedAttempts = 0;
    let renewals = 0;
    for (;;) {
      if (stop.signal.aborted) throw stopped();
      const link = await linkFor(partNumber);
      if (link.sizeBytes !== part.sizeBytes) {
        throw new UploadEnded('failed', `Storage expects part ${partNumber} to be ${link.sizeBytes} bytes, not ${part.sizeBytes}`, {
          partNumber,
          status: null,
        });
      }
      const answer = await put(part, link);
      if (stop.signal.aborted) throw stopped();
      const status = answer instanceof Error ? null : answer.status;
      if (status === HTTP_FORBIDDEN) {
        renewals += 1;
        if (renewals > limits.linkRenewalsPerPart) {
          throw new UploadEnded('expired', `Storage kept refusing the link for part ${partNumber}`, { partNumber, status });
        }
        if (links.get(partNumber) === link) links.delete(partNumber);
        continue;
      }
      if (!(answer instanceof Error) && succeeded(answer.status)) {
        if (!answer.etag) {
          throw new UploadEnded(
            'receipt-unreadable',
            'Storage took the part but this site cannot read its receipt (the ETag header is not exposed)',
            { partNumber, status: answer.status },
          );
        }
        receipts.set(partNumber, answer.etag);
        confirmedBytes += part.sizeBytes;
        report();
        return;
      }
      failedAttempts += 1;
      if (failedAttempts >= limits.attemptsPerPart) {
        const message = answer instanceof Error ? answer.message : `Storage answered ${answer.status} for part ${partNumber}`;
        throw new UploadEnded('failed', message, { partNumber, status });
      }
      await wait(limits.firstRetryWaitMs * limits.retryWaitGrowth ** (failedAttempts - 1), stop.signal);
    }
  }

  async function worker(): Promise<void> {
    try {
      for (let part = waiting.shift(); part && !stop.signal.aborted; part = waiting.shift()) {
        busy.add(part.partNumber);
        try {
          await sendPart(part);
        } finally {
          busy.delete(part.partNumber);
        }
      }
    } catch (error) {
      firstEnd ??= error;
      stop.abort();
    }
  }

  const workers = Array.from({ length: Math.min(limits.partsInFlight, parts.length) }, worker);
  return Promise.all(workers).then(() => {
    if (firstEnd !== null) throw firstEnd;
    if (stop.signal.aborted) throw stopped();
    return parts.map((part) => ({ partNumber: part.partNumber, etag: receipts.get(part.partNumber) ?? '' }));
  });
}

async function abortQuietly(storage: PartStorage, uploadId: string): Promise<void> {
  try {
    await storage.abort(uploadId);
  } catch {
    return;
  }
}

export async function uploadInParts(request: PartUploadRequest): Promise<PartUploadResult> {
  const cancelled = () => request.signal?.aborted === true;
  if (cancelled()) return failure(null, true);
  const totalBytes = request.blob.size;
  let answer: UploadStartAnswer;
  try {
    answer = await request.storage.start({ name: request.name, mime: request.mime, sizeBytes: totalBytes, sha256: request.sha256 });
  } catch (error) {
    return failure(new UploadEnded('refused', messageOf(error)), cancelled());
  }
  if (!answer.uploadNeeded) {
    request.onProgress?.(totalBytes, totalBytes);
    return { ok: true, mediaId: answer.mediaId };
  }
  const stop = new AbortController();
  const onCancel = () => stop.abort();
  request.signal?.addEventListener('abort', onCancel, { once: true });
  try {
    if (cancelled()) throw new UploadEnded('cancelled', 'The upload was cancelled');
    const plan = planParts(totalBytes, answer.partSizeBytes, answer.partCount);
    if (!plan.ok) throw new UploadEnded('failed', plan.problem);
    const limits = { ...PART_UPLOAD_LIMITS, ...request.limits };
    const receipts = await sendAllParts({ request, limits, uploadId: answer.uploadId, parts: plan.parts, stop });
    if (cancelled()) throw new UploadEnded('cancelled', 'The upload was cancelled');
    await request.storage.complete(answer.uploadId, receipts);
    return { ok: true, mediaId: answer.mediaId };
  } catch (error) {
    stop.abort();
    await abortQuietly(request.storage, answer.uploadId);
    return failure(error, cancelled());
  } finally {
    request.signal?.removeEventListener('abort', onCancel);
  }
}
