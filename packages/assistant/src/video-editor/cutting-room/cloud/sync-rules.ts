export type CloudStorage = { readonly usedBytes: number; readonly limitBytes: number | null; readonly enabled: boolean };

export type Link = { readonly docId: string | null; readonly version: number; readonly dirty: boolean; readonly mark: string | null };

export type Remote = { readonly docId: string; readonly version: number };

export type Download = { readonly docId: string; readonly localId: string | null; readonly replacesChange: boolean };

export type Upload = { readonly localId: string; readonly docId: string; readonly version: number };

export type SyncPlan = {
  readonly downloads: readonly Download[];
  readonly uploads: readonly Upload[];
  readonly creates: readonly string[];
  readonly dropLocal: readonly string[];
  readonly dropRemote: readonly string[];
};

export const NEW_LINK: Link = { docId: null, version: 0, dirty: true, mark: null };

const BYTES_PER_KILOBYTE = 1024;
const SIZE_WORDS = ['bytes', 'KB', 'MB', 'GB', 'TB'] as const;
const ONE_DECIMAL_BELOW = 10;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HEX = 16;

export function cloudAllowed(storage: CloudStorage | null): boolean {
  if (!storage || !storage.enabled) return false;
  return storage.limitBytes === null || storage.limitBytes > 0;
}

export function sizeWords(bytes: number): string {
  let value = Math.max(0, bytes);
  let step = 0;
  while (value >= BYTES_PER_KILOBYTE && step < SIZE_WORDS.length - 1) {
    value /= BYTES_PER_KILOBYTE;
    step += 1;
  }
  const shown = step === 0 || value >= ONE_DECIMAL_BELOW ? Math.round(value).toString() : value.toFixed(1);
  return `${shown} ${SIZE_WORDS[step]}`;
}

export function storageWords(storage: CloudStorage): string {
  const used = sizeWords(storage.usedBytes);
  return storage.limitBytes === null ? `Online: ${used} used` : `Online: ${used} of ${sizeWords(storage.limitBytes)} used`;
}

export function contentMark(text: string): string {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return `${text.length.toString(HEX)}-${hash.toString(HEX)}`;
}

export function planSync(localIds: readonly string[], links: Readonly<Record<string, Link>>, remotes: readonly Remote[], tombstones: readonly string[]): SyncPlan {
  const localOfDoc = new Map<string, string>();
  for (const localId of localIds) {
    const docId = links[localId]?.docId;
    if (docId) localOfDoc.set(docId, localId);
  }
  const gone = new Set(tombstones);
  const remoteIds = new Set(remotes.map((remote) => remote.docId));
  const downloads: Download[] = [];
  const uploads: Upload[] = [];
  const creates: string[] = [];
  const dropLocal: string[] = [];
  for (const remote of remotes) {
    if (gone.has(remote.docId)) continue;
    const localId = localOfDoc.get(remote.docId) ?? null;
    const link = localId === null ? null : links[localId];
    if (localId === null || !link) downloads.push({ docId: remote.docId, localId: null, replacesChange: false });
    else if (remote.version > link.version) downloads.push({ docId: remote.docId, localId, replacesChange: link.dirty });
    else if (link.dirty) uploads.push({ localId, docId: remote.docId, version: remote.version });
  }
  for (const localId of localIds) {
    const link = links[localId];
    if (!link || link.docId === null) creates.push(localId);
    else if (!remoteIds.has(link.docId) && !gone.has(link.docId)) {
      if (link.dirty) creates.push(localId);
      else dropLocal.push(localId);
    }
  }
  return { downloads, uploads, creates, dropLocal, dropRemote: tombstones.filter((docId) => remoteIds.has(docId)) };
}
