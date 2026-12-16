import type { TextTrack } from '../model/text-piece';
import { loadFont } from '../text/font-loader';

export function filmFontIds(textTracks: readonly TextTrack[]): string[] {
  return [...new Set(textTracks.flatMap((track) => track.items.map((item) => item.content.fontId)))];
}

export async function loadFilmFonts(textTracks: readonly TextTrack[], load: (fontId: string) => Promise<boolean> = loadFont): Promise<void> {
  await Promise.all(filmFontIds(textTracks).map((fontId) => load(fontId)));
}
