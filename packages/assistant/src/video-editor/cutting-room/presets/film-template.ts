export const FILM_TEMPLATE_KIND = 'film';
export const FILM_TEMPLATE_MOST_SLOTS = 200;
export const SLOT_MISSING = 'slot';

const MS_PER_SECOND = 1000;
const DEVICE_FIELDS: readonly string[] = ['takeId', 'mediaId', 'name', 'sourceMs', 'inMs', 'outMs', 'url', 'id', 'recorded', 'missing'];
const MUSIC_FILE_FIELDS: readonly string[] = ['samples', 'sounds'];

export type SlotKind = 'video' | 'photo';

export type SlotClip = Readonly<Record<string, unknown>> & {
  readonly slot: number;
  readonly kind: SlotKind;
  readonly startS: number;
  readonly seconds: number;
};

export type TemplateFilm = Readonly<Record<string, unknown>> & {
  readonly kind: typeof FILM_TEMPLATE_KIND;
  readonly media: { readonly shape?: string; readonly clips: readonly SlotClip[] };
};

export type FilmTemplateBody = { readonly film: TemplateFilm };

export type PickedMedia = { readonly kind: SlotKind; readonly durationMs: number };

export type SlotFill = {
  readonly seconds: number;
  readonly sourceMs: number;
  readonly inMs: number;
  readonly outMs: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function without(record: Readonly<Record<string, unknown>>, fields: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !fields.includes(key)));
}

function byStart(one: Readonly<Record<string, unknown>>, other: Readonly<Record<string, unknown>>): number {
  return Number(one.startS) - Number(other.startS);
}

function slotOf(clip: Readonly<Record<string, unknown>>, slot: number): SlotClip | null {
  if (!finite(clip.startS) || !finite(clip.seconds) || clip.startS < 0 || clip.seconds <= 0) return null;
  const kind: SlotKind = clip.kind === 'photo' ? 'photo' : 'video';
  return { ...without(clip, DEVICE_FIELDS), kind, startS: clip.startS, seconds: clip.seconds, slot };
}

function slotsOf(clips: readonly unknown[]): SlotClip[] | null {
  const records = clips.filter(isRecord);
  if (records.length !== clips.length || records.length > FILM_TEMPLATE_MOST_SLOTS) return null;
  const slots: SlotClip[] = [];
  for (const [index, clip] of [...records].sort(byStart).entries()) {
    const slot = slotOf(clip, index + 1);
    if (!slot) return null;
    slots.push(slot);
  }
  return slots;
}

export function makeFilmTemplate(film: unknown): FilmTemplateBody | null {
  if (!isRecord(film) || film.kind !== FILM_TEMPLATE_KIND) return null;
  const media = isRecord(film.media) ? film.media : {};
  const slots = slotsOf(Array.isArray(media.clips) ? media.clips : []);
  if (!slots) return null;
  const music = isRecord(film.music) ? { music: without(film.music, MUSIC_FILE_FIELDS) } : {};
  return {
    film: {
      ...film,
      ...music,
      kind: FILM_TEMPLATE_KIND,
      media: { ...(typeof media.shape === 'string' ? { shape: media.shape } : {}), clips: slots },
    },
  };
}

function isSlot(clip: unknown, slot: number): boolean {
  return (
    isRecord(clip) &&
    clip.slot === slot &&
    (clip.kind === 'video' || clip.kind === 'photo') &&
    DEVICE_FIELDS.every((field) => !(field in clip)) &&
    finite(clip.startS) &&
    clip.startS >= 0 &&
    finite(clip.seconds) &&
    clip.seconds > 0
  );
}

export function readFilmTemplateBody(saved: unknown): FilmTemplateBody | null {
  if (!isRecord(saved) || !isRecord(saved.film)) return null;
  const { film } = saved;
  if (film.kind !== FILM_TEMPLATE_KIND || !isRecord(film.media) || !Array.isArray(film.media.clips)) return null;
  const { clips } = film.media;
  if (clips.length > FILM_TEMPLATE_MOST_SLOTS || !clips.every((clip, index) => isSlot(clip, index + 1))) return null;
  if (isRecord(film.music) && MUSIC_FILE_FIELDS.some((field) => field in (film.music as Record<string, unknown>))) return null;
  return { film: film as TemplateFilm };
}

export function templateSlotCount(body: FilmTemplateBody): number {
  return body.film.media.clips.length;
}

export function templateLengthMs(body: FilmTemplateBody): number {
  return body.film.media.clips.reduce((most, clip) => Math.max(most, (clip.startS + clip.seconds) * MS_PER_SECOND), 0);
}

export function slotFill(slotSeconds: number, speed: number, picked: PickedMedia): SlotFill {
  const slotSourceMs = slotSeconds * MS_PER_SECOND * speed;
  if (picked.kind === 'photo') return { seconds: slotSeconds, sourceMs: slotSourceMs, inMs: 0, outMs: slotSourceMs };
  const sourceMs = Math.max(0, picked.durationMs);
  return { seconds: slotSeconds, sourceMs, inMs: 0, outMs: Math.min(sourceMs, slotSourceMs) };
}
