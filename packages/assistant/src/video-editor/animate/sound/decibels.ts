const DB_PER_DECADE = 20;

export function decibelsOf(volume: number, quietestDb: number): number {
  return volume > 0 ? Math.max(quietestDb, DB_PER_DECADE * Math.log10(volume)) : quietestDb;
}

export function volumeOfDecibels(db: number, quietestDb: number): number {
  return db <= quietestDb ? 0 : 10 ** (db / DB_PER_DECADE);
}

export function decibelsOfVolume(volume: number): number {
  return DB_PER_DECADE * Math.log10(volume);
}
