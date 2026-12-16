import { STILL_DEFAULT_MS } from '../../cutting-room/model/timeline';
import { mediaKindOf } from '../../cutting-room/storage/import-media';
import { makeMediaLink } from '../../cutting-room/storage/media-links';
import { elementFacts } from '../../cutting-room/storage/probe-take';
import { appendClip, type VideoClipKind } from '../video-clips';
import { addToBin, type BinItem, setMediaProblem } from './media-store';
import { keepMedia } from './media-takes';

let nextBinId = 0;

function plainName(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

async function lengthOf(blob: Blob, kind: VideoClipKind): Promise<number> {
  if (kind === 'photo') return STILL_DEFAULT_MS;
  return (await elementFacts(blob)).durationMs;
}

export function placeBinItem(item: BinItem, atS?: number): void {
  appendClip(item.url, item.name, item.kind, item.durationMs, atS, item.takeId);
}

export async function addMediaBlob(blob: Blob, fileName: string, atS?: number): Promise<boolean> {
  const kind = mediaKindOf(blob.type, fileName);
  if (kind !== 'video' && kind !== 'photo') {
    setMediaProblem(`"${fileName}" is not a video or a photo.`);
    return false;
  }
  try {
    const durationMs = await lengthOf(blob, kind);
    nextBinId += 1;
    const takeId = await keepMedia(blob, plainName(fileName), kind);
    const item: BinItem = {
      id: `bin-${nextBinId}`,
      name: plainName(fileName),
      url: makeMediaLink(blob),
      kind,
      durationMs,
      ...(takeId ? { takeId } : {}),
    };
    addToBin(item);
    placeBinItem(item, atS);
    return true;
  } catch (error) {
    setMediaProblem(`"${fileName}" could not be read: ${(error as Error).message}`);
    return false;
  }
}

export async function addMediaFiles(files: readonly File[]): Promise<void> {
  setMediaProblem(null);
  for (const file of files) await addMediaBlob(file, file.name);
}
