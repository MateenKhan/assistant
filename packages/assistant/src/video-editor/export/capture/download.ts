import { installedHost } from '../../cutting-room/host/current';
import { linkDownload } from './link-download';
import { hasNoticeHost, useSaveNotice } from './save-notice-store';
import { routeFor, shareMimeType } from './save-route';
import { fileFor } from './share-file';

export type MeasuredTake = {
  readonly durationMs: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly thumb: Blob | null;
};

export type DownloadExtras = { readonly bytes?: ArrayBuffer; readonly measured?: MeasuredTake };

export type DownloadListener = (blob: Blob, filename: string, extras: DownloadExtras) => void;

export type FinishedTake = { readonly blob: Blob; readonly filename: string; readonly extras: DownloadExtras };

const downloadListeners = new Set<DownloadListener>();

export function listenToDownloads(listener: DownloadListener): () => void {
  downloadListeners.add(listener);
  return () => downloadListeners.delete(listener);
}

const NO_EXTENSION = 'file';

export function sharedKindOf(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? NO_EXTENSION : filename.slice(dot + 1).toLowerCase();
}

function reportShared(filename: string): void {
  installedHost()?.analytics?.fileShared(sharedKindOf(filename));
}

const SHARED_KIND = /^(video|image)\//;

function wantsShareSheet(blob: Blob, name: string): boolean {
  if (!hasNoticeHost() || !SHARED_KIND.test(shareMimeType(blob.type))) return false;
  return routeFor(navigator, fileFor(blob, name)) === 'share';
}

export type HeldDownload = { readonly blob: Blob; readonly filename: string; readonly save: () => void };

type DownloadHold = (held: HeldDownload) => void;

let nextHold: DownloadHold | null = null;

export function holdNextDownload(hold: DownloadHold): () => void {
  nextHold = hold;
  return () => {
    if (nextHold === hold) nextHold = null;
  };
}

export function downloadBlob(blob: Blob, filename: string, extras: DownloadExtras = {}): void {
  const hold = nextHold;
  nextHold = null;
  if (hold) {
    hold({ blob, filename, save: () => deliver(blob, filename, extras) });
    return;
  }
  deliver(blob, filename, extras);
}

export function keepWithoutSaving(take: FinishedTake): void {
  for (const listener of downloadListeners) listener(take.blob, take.filename, take.extras);
}

function deliver(blob: Blob, filename: string, extras: DownloadExtras): void {
  keepWithoutSaving({ blob, filename, extras });
  reportShared(filename);
  if (wantsShareSheet(blob, filename)) {
    useSaveNotice.getState().offer({ blob, name: filename });
    return;
  }
  linkDownload(blob, filename);
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('canvas.toBlob returned null — capture failed'));
    }, 'image/png');
  });
}
