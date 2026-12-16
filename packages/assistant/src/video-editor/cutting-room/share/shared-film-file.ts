import { type MediaEntry, type MediaKind, mediaOf, usedTakeIds } from '../cloud/media-manifest';
import { type ProjectFile, projectFile } from '../cloud/project-file';
import { contentMark } from '../cloud/sync-rules';
import type { Edit } from '../model/timeline';
import type { ProjectMeta } from '../projects/project-record';

export type SharedAccess = 'view' | 'edit';

export type SharedAnswer = {
  readonly access: SharedAccess;
  readonly needsSignIn: boolean;
  readonly mayManage: boolean;
  readonly title: string;
  readonly json: unknown;
  readonly version: number | null;
};

export type SharedOrigin = { readonly meta: ProjectMeta; readonly media: readonly MediaEntry[]; readonly seen: readonly string[] };

type TakeFacts = { readonly id: string; readonly name: string; readonly kind: MediaKind; readonly durationMs: number };

const SIGN_IN_NEED = 'sign_in';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readSharedAnswer(body: Record<string, unknown>): SharedAnswer {
  const document = isRecord(body.document) ? body.document : null;
  const version = document && typeof document.version === 'number' && Number.isInteger(document.version) ? document.version : null;
  return {
    access: body.access === 'edit' && version !== null ? 'edit' : 'view',
    needsSignIn: body.needs === SIGN_IN_NEED,
    mayManage: body.mayManage === true,
    title: typeof body.title === 'string' ? body.title.trim() : '',
    json: body.json,
    version,
  };
}

export function seenWithDevice(edit: Edit, deviceTakeIds: readonly string[]): Edit {
  const seen = new Set(edit.seen);
  const extra = deviceTakeIds.filter((id) => !seen.has(id));
  return extra.length === 0 ? edit : { ...edit, seen: [...edit.seen, ...extra] };
}

export function sharedFileOf(origin: SharedOrigin, edit: Edit, takes: readonly TakeFacts[]): ProjectFile {
  const used = usedTakeIds(edit);
  const seen = [...new Set([...origin.seen, ...used])];
  const sent: Edit = { ...edit, seen };
  return projectFile(origin.meta, sent, mediaOf(sent, takes, origin.media));
}

export function sharedMark(file: ProjectFile): string {
  return contentMark(JSON.stringify(file));
}
