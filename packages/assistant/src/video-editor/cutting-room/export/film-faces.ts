import type { TextTrack } from '../model/text-piece';
import { fontRow } from '../text/font-catalogue';
import { isRichItem } from '../text/rich-item';
import { UnsupportedHere, type JobFont } from './film-job';

export function richFontIds(textTracks: readonly TextTrack[]): string[] {
  return [...new Set(textTracks.flatMap((track) => track.items.filter((item) => isRichItem(item.content) || item.overlay !== undefined).map((item) => item.content.fontId)))];
}

async function fontFile(fontId: string): Promise<JobFont | null> {
  const row = fontRow(fontId);
  if (!row) return null;
  const response = await fetch((await row.fileAddress()).default);
  return response.ok ? { family: row.family, bytes: await response.arrayBuffer() } : null;
}

export async function richFonts(textTracks: readonly TextTrack[]): Promise<JobFont[]> {
  const files = await Promise.all(richFontIds(textTracks).map(fontFile));
  return files.filter((file): file is JobFont => file !== null);
}

function fontSet(): FontFaceSet | null {
  if (typeof document !== 'undefined') return document.fonts;
  return (globalThis as { fonts?: FontFaceSet }).fonts ?? null;
}

export async function addJobFonts(fonts: readonly JobFont[]): Promise<void> {
  if (fonts.length === 0) return;
  const set = fontSet();
  if (!set || typeof FontFace === 'undefined') throw new UnsupportedHere('This browser cannot load the film fonts here.');
  for (const font of fonts) {
    const face = new FontFace(font.family, font.bytes);
    await face.load();
    set.add(face);
  }
}
