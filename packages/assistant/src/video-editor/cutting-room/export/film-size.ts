export const FILM_HEIGHTS = [720, 1080, 1440, 2160] as const;
export type FilmHeight = (typeof FILM_HEIGHTS)[number];
export const FILM_RATES = [24, 25, 30, 60] as const;
export type FilmRate = (typeof FILM_RATES)[number];

export const PHONE_HEIGHT: FilmHeight = 1080;
export const PHONE_RATE: FilmRate = 30;
export const DESKTOP_HEIGHT: FilmHeight = 1080;

export type FilmSettings = { readonly height: FilmHeight; readonly fps: FilmRate };

export const HEIGHT_WORDS: Readonly<Record<FilmHeight, string>> = { 720: '720p', 1080: '1080p (Full HD)', 1440: '1440p', 2160: '4K' };

export function isFilmHeight(value: number): value is FilmHeight {
  return (FILM_HEIGHTS as readonly number[]).includes(value);
}

export function isFilmRate(value: number): value is FilmRate {
  return (FILM_RATES as readonly number[]).includes(value);
}

function nearestRate(fps: number): FilmRate {
  return FILM_RATES.reduce((best, rate) => (Math.abs(rate - fps) < Math.abs(best - fps) ? rate : best), PHONE_RATE);
}

export function defaultSettings(onPhone: boolean, takeFps: number | null): FilmSettings {
  if (onPhone) return { height: PHONE_HEIGHT, fps: PHONE_RATE };
  return { height: DESKTOP_HEIGHT, fps: takeFps ? nearestRate(takeFps) : PHONE_RATE };
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

export function filmSize(aspectWidth: number, aspectHeight: number, settings: FilmSettings): { width: number; height: number } {
  const short = settings.height;
  if (aspectWidth >= aspectHeight) return { width: even((short * aspectWidth) / aspectHeight), height: short };
  return { width: short, height: even((short * aspectHeight) / aspectWidth) };
}
