import { routeFor, shareMimeType } from './save-route';
import { linkDownload } from './link-download';

export type ShareOutcome = 'shared' | 'cancelled' | 'downloaded';

const ABORT_ERROR = 'AbortError';

export function fileFor(blob: Blob, name: string): File {
  return new File([blob], name, { type: shareMimeType(blob.type) });
}

export function shareFile(blob: Blob, name: string): Promise<ShareOutcome> {
  const file = fileFor(blob, name);
  return navigator.share({ files: [file] }).then(
    (): ShareOutcome => 'shared',
    (error: unknown): ShareOutcome => {
      if (error instanceof DOMException && error.name === ABORT_ERROR) return 'cancelled';
      linkDownload(blob, name);
      return 'downloaded';
    },
  );
}

export function saveFromTap(blob: Blob, name: string, onFallback: () => void): void {
  if (routeFor(navigator, fileFor(blob, name)) !== 'share') {
    linkDownload(blob, name);
    return;
  }
  void shareFile(blob, name).then((outcome) => {
    if (outcome === 'downloaded') onFallback();
  });
}
