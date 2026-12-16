import { create } from 'zustand';
import { type SharedRef, sharedFilmRefOf } from '../../cutting-room/host/share-address';
import { makeMediaLink } from '../../cutting-room/storage/media-links';
import { askServer } from '../../cutting-room/storage/own-server';
import { kindOf, useVideoClips, type VideoClip } from '../video-clips';
import { batchesOf, cloudPlan, READ_IDS_MOST, type ReadLink, readLinksOf, readRouteOf } from './cloud-clips-plan';
import { keepMedia } from './media-takes';

const DOWNLOADS_AT_ONCE = 2;
const KIBIBYTE_BYTES = 1024;
const MOST_KEPT_BYTES = 2 * KIBIBYTE_BYTES * KIBIBYTE_BYTES * KIBIBYTE_BYTES;

export type CloudClipsState = {
  readonly loading: boolean;
  readonly filesDone: number;
  readonly filesTotal: number;
  readonly bytesDone: number;
  readonly bytesTotal: number;
};

const IDLE: CloudClipsState = { loading: false, filesDone: 0, filesTotal: 0, bytesDone: 0, bytesTotal: 0 };

export const useCloudClips = create<CloudClipsState>(() => IDLE);

export type CloudPorts = {
  readonly ask: (path: string, body: unknown) => Promise<unknown>;
  readonly download: (link: ReadLink, signal: AbortSignal, onBytes: (bytes: number) => void) => Promise<Blob>;
  readonly keep: (blob: Blob, clip: VideoClip) => Promise<string | null>;
  readonly shareRef: () => SharedRef | null;
  readonly now: () => number;
  readonly addressOf: (blob: Blob) => string;
};

async function streamedBlob(link: ReadLink, signal: AbortSignal, onBytes: (bytes: number) => void): Promise<Blob> {
  const response = await fetch(link.url, { signal, credentials: 'omit' });
  if (!response.ok || !response.body) throw new Error(`download refused: ${response.status}`);
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.byteLength);
  }
  return new Blob(chunks, { type: link.mime || response.headers.get('content-type') || '' });
}

const BROWSER_PORTS: CloudPorts = {
  ask: (path, body) => askServer(path, 'POST', body),
  download: streamedBlob,
  keep: (blob, clip) => keepMedia(blob, clip.name, kindOf(clip), clip.takeId),
  shareRef: () => (typeof window === 'undefined' ? null : sharedFilmRefOf(window.location.search)),
  now: () => Date.now(),
  addressOf: makeMediaLink,
};

let running: AbortController | null = null;

export function stopCloudClips(): void {
  running?.abort();
  running = null;
  useCloudClips.setState(IDLE);
}

function changeClips(signal: AbortSignal, change: (clip: VideoClip) => VideoClip | null): void {
  if (signal.aborted) return;
  useVideoClips.setState((state) => ({
    clips: state.clips.map((clip) => change(clip) ?? clip),
  }));
}

function markAbsent(signal: AbortSignal, mediaIds: ReadonlySet<string>, clipIds: ReadonlySet<string>): void {
  if (mediaIds.size === 0 && clipIds.size === 0) return;
  changeClips(signal, (clip) => {
    if (clip.missing !== 'loading') return null;
    const gone = clipIds.has(clip.id) || (clip.mediaId !== undefined && mediaIds.has(clip.mediaId));
    return gone ? { ...clip, missing: 'absent' } : null;
  });
}

async function askLinks(
  ports: CloudPorts,
  ids: readonly string[],
  fields: Readonly<Record<string, string>>,
  path: string,
): Promise<Map<string, ReadLink>> {
  const links = new Map<string, ReadLink>();
  for (const batch of batchesOf(ids, READ_IDS_MOST)) {
    try {
      for (const link of readLinksOf(await ports.ask(path, { ...fields, ids: batch }))) links.set(link.id, link);
    } catch {
      continue;
    }
  }
  return links;
}

function addProgress(signal: AbortSignal, files: number, bytes: number): void {
  if (signal.aborted) return;
  useCloudClips.setState((state) => ({ filesDone: state.filesDone + files, bytesDone: state.bytesDone + bytes }));
}

export async function loadCloudClips(ports: CloudPorts = BROWSER_PORTS): Promise<void> {
  running?.abort();
  const controller = new AbortController();
  running = controller;
  const { signal } = controller;
  const plan = cloudPlan(useVideoClips.getState().clips);
  markAbsent(signal, new Set(), new Set(plan.absentClipIds));
  const route = readRouteOf(ports.shareRef());
  if (!route || plan.mediaIds.length === 0) {
    markAbsent(signal, new Set(plan.mediaIds), new Set());
    if (running === controller) running = null;
    return;
  }
  useCloudClips.setState({ ...IDLE, loading: true, filesTotal: plan.mediaIds.length });
  const links = await askLinks(ports, plan.mediaIds, route.fields, route.path);
  if (signal.aborted) return;
  const unread = new Set(plan.mediaIds.filter((id) => !links.has(id)));
  markAbsent(signal, unread, new Set());
  addProgress(signal, unread.size, 0);
  const bytesTotal = [...links.values()].reduce((sum, link) => sum + link.sizeBytes, 0);
  useCloudClips.setState({ bytesTotal });
  const queue = [...links.values()];
  const fetchOne = async (first: ReadLink): Promise<void> => {
    let counted = 0;
    try {
      if (first.sizeBytes > MOST_KEPT_BYTES) throw new Error('too large to keep');
      const link =
        first.expiresAtMs <= ports.now() ? ((await askLinks(ports, [first.id], route.fields, route.path)).get(first.id) ?? first) : first;
      const blob = await ports.download(link, signal, (bytes) => {
        const room = Math.max(0, first.sizeBytes - counted);
        const step = Math.min(bytes, room);
        counted += step;
        addProgress(signal, 0, step);
      });
      if (signal.aborted) return;
      const owner = useVideoClips.getState().clips.find((clip) => clip.mediaId === first.id && clip.missing === 'loading');
      if (!owner) return;
      const takeId = await ports.keep(blob, owner);
      const url = ports.addressOf(blob);
      changeClips(signal, (clip) => {
        if (clip.mediaId !== first.id || clip.missing !== 'loading') return null;
        const { missing: _missing, ...rest } = clip;
        return { ...rest, url, ...(takeId ? { takeId } : {}) };
      });
    } catch {
      markAbsent(signal, new Set([first.id]), new Set());
    } finally {
      addProgress(signal, 1, Math.max(0, first.sizeBytes - counted));
    }
  };
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next && !signal.aborted; next = queue.shift()) await fetchOne(next);
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, worker));
  if (signal.aborted) return;
  useCloudClips.setState({ loading: false });
  if (running === controller) running = null;
}
