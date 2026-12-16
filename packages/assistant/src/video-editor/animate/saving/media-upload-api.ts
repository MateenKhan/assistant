import type { PartLink, PartReceipt, PartStorage, UploadStartAnswer, UploadStartRequest } from '../../packages/saving';
import { askServer, type ServerBody, ServerRefusal, type UpgradePlan } from '../legacy/cutting-room/storage/own-server';

export type AskServer = (path: string, method: string, sent?: unknown) => Promise<ServerBody>;

export type StorageRefusal = {
  readonly status: number;
  readonly code: string | null;
  readonly message: string;
  readonly upgradeUrl: string | null;
  readonly upgradePlan: UpgradePlan | null;
};

export type ClipStorage = PartStorage & {
  readonly lastRefusal: () => StorageRefusal | null;
  readonly storedIds: () => Promise<ReadonlySet<string>>;
};

const MEDIA_ROOT = '/api/video/media';
const UPLOADS_ROOT = `${MEDIA_ROOT}/uploads`;
const STORED_STATE = 'stored';
const LIST_PAGE_SIZE = 100;

const isRecord = (value: unknown): value is ServerBody => typeof value === 'object' && value !== null && !Array.isArray(value);

function numberOf(value: unknown): number | null {
  const number = typeof value === 'string' && value !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function refusalOf(error: ServerRefusal): StorageRefusal {
  const { status, code, message, upgradeUrl, upgradePlan } = error;
  return { status, code, message, upgradeUrl, upgradePlan };
}

function startAnswerOf(body: ServerBody): UploadStartAnswer {
  const media = isRecord(body.media) ? body.media : {};
  const mediaId = textOf(media.id);
  if (mediaId === '') throw new Error('Storage gave no file id for the upload');
  if (body.uploadNeeded !== true) return { uploadNeeded: false, mediaId };
  const upload = isRecord(body.upload) ? body.upload : {};
  const partSizeBytes = numberOf(upload.partSizeBytes);
  const partCount = numberOf(upload.partCount);
  if (partSizeBytes === null || partCount === null) throw new Error('Storage gave no part plan for the upload');
  return { uploadNeeded: true, mediaId, uploadId: mediaId, partSizeBytes, partCount };
}

function linkOf(value: unknown): PartLink | null {
  if (!isRecord(value)) return null;
  const partNumber = numberOf(value.partNumber);
  const sizeBytes = numberOf(value.sizeBytes);
  const url = textOf(value.url);
  const expiresAt = typeof value.expiresAt === 'number' ? value.expiresAt : textOf(value.expiresAt);
  if (partNumber === null || sizeBytes === null || url === '') return null;
  return { partNumber, sizeBytes, url, expiresAt };
}

const uploadPath = (uploadId: string): string => `${UPLOADS_ROOT}/${encodeURIComponent(uploadId)}`;

export function clipStorage(documentId: string, ask: AskServer = askServer): ClipStorage {
  let refusal: StorageRefusal | null = null;
  const asked = async (path: string, method: string, sent?: unknown): Promise<ServerBody> => {
    try {
      return await ask(path, method, sent);
    } catch (error) {
      if (error instanceof ServerRefusal) refusal = refusalOf(error);
      throw error;
    }
  };
  return {
    lastRefusal: () => refusal,
    start: async (request: UploadStartRequest) => {
      refusal = null;
      const { name, mime, sizeBytes, sha256 } = request;
      const sent = { documentId, name, mime, sizeBytes, ...(sha256 === undefined ? {} : { sha256 }) };
      return startAnswerOf(await asked(UPLOADS_ROOT, 'POST', sent));
    },
    partLinks: async (uploadId: string, partNumbers: readonly number[]) => {
      const body = await asked(`${uploadPath(uploadId)}/parts`, 'POST', { partNumbers });
      const parts = Array.isArray(body.parts) ? body.parts : [];
      return parts.map(linkOf).filter((link): link is PartLink => link !== null);
    },
    complete: async (uploadId: string, receipts: readonly PartReceipt[]) => {
      await asked(`${uploadPath(uploadId)}/complete`, 'POST', { parts: receipts });
    },
    abort: async (uploadId: string) => {
      await ask(uploadPath(uploadId), 'DELETE');
    },
    storedIds: async () => {
      const ids = new Set<string>();
      let cursor: string | null = null;
      do {
        const query = new URLSearchParams({ documentId, pageSize: String(LIST_PAGE_SIZE), ...(cursor ? { cursor } : {}) });
        const body = await asked(`${MEDIA_ROOT}?${query.toString()}`, 'GET');
        const files = Array.isArray(body.files) ? body.files : [];
        for (const file of files) if (isRecord(file) && file.state === STORED_STATE && textOf(file.id) !== '') ids.add(textOf(file.id));
        cursor = textOf(body.nextCursor) || null;
      } while (cursor !== null);
      return ids;
    },
  };
}
