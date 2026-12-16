export const FORMER_MUSIC_HOME_ROW = 'music-1';

export type SoundRowsOfOlderFilm = {
  readonly rows: readonly string[];
  readonly former: readonly string[];
};

export function composedHomeRow(soundRows: readonly string[]): string {
  return soundRows.includes(FORMER_MUSIC_HOME_ROW) ? FORMER_MUSIC_HOME_ROW : soundRows[0];
}

export function composedRowOf(soundRows: readonly string[], rowId: string | undefined): string {
  return rowId !== undefined && soundRows.includes(rowId) ? rowId : composedHomeRow(soundRows);
}

export function soundRowsOfOlderFilm(audio: readonly string[], music: readonly string[]): SoundRowsOfOlderFilm {
  const present = new Set(audio);
  const added = music.filter((id) => !present.has(id));
  return { rows: [...audio, ...added], former: [...audio.slice(0, 1), ...added] };
}

export function withoutEmptyFormerRows(
  rows: readonly string[],
  former: ReadonlySet<string>,
  holds: (rowId: string) => boolean,
): readonly string[] {
  const kept = rows.filter((id) => !former.has(id) || holds(id));
  return kept.length > 0 ? kept : rows.slice(0, 1);
}
