import { type CustomInstrument, type FavouriteKit, type FavouritePad, PADS_PER_INSTRUMENT } from './composer-model';
import { FAVOURITES_INSTRUMENT, isBuiltInInstrument } from './instruments';

export type { FavouriteKit, FavouritePad } from './composer-model';
export { FAVOURITES_INSTRUMENT } from './instruments';

export type PadSource = {
  readonly instrument: string;
  readonly type?: string;
  readonly octave: number;
  readonly kit?: FavouriteKit;
  readonly allNotes?: boolean;
};

export type PadSound = {
  readonly instrument: string;
  readonly type: string | undefined;
  readonly pad: number;
  readonly octave: number;
  readonly allNotes?: true;
  readonly chord?: true;
};

export function sameFavourite(one: FavouritePad, other: FavouritePad): boolean {
  return (
    one.instrument === other.instrument &&
    one.type === other.type &&
    one.pad === other.pad &&
    one.octave === other.octave &&
    (one.allNotes === true) === (other.allNotes === true) &&
    (one.chord === true) === (other.chord === true)
  );
}

function voicing(allNotes: boolean | undefined, chord: boolean | undefined): Pick<PadSound, 'allNotes' | 'chord'> {
  return { ...(allNotes ? { allNotes: true } : {}), ...(chord ? { chord: true } : {}) };
}

export function favouriteSlotOf(favourites: FavouriteKit, pad: FavouritePad): number {
  return favourites.findIndex((slot) => slot !== null && sameFavourite(slot, pad));
}

export function favouriteCount(favourites: FavouriteKit): number {
  return favourites.reduce((count, slot) => (slot ? count + 1 : count), 0);
}

export function favouritesFull(favourites: FavouriteKit): boolean {
  return favouriteCount(favourites) >= PADS_PER_INSTRUMENT;
}

function withoutTrailingHoles(favourites: readonly (FavouritePad | null)[]): FavouriteKit {
  let end = favourites.length;
  while (end > 0 && favourites[end - 1] === null) end -= 1;
  return favourites.slice(0, end);
}

export function withFavourite(favourites: FavouriteKit, pad: FavouritePad): FavouriteKit | null {
  const hole = favourites.indexOf(null);
  if (hole >= 0 && hole < PADS_PER_INSTRUMENT) return favourites.map((slot, index) => (index === hole ? pad : slot));
  if (favourites.length >= PADS_PER_INSTRUMENT) return null;
  return [...favourites, pad];
}

export function withoutFavouriteAt(favourites: FavouriteKit, slot: number): FavouriteKit {
  if (slot < 0 || slot >= favourites.length || favourites[slot] === null) return favourites;
  return withoutTrailingHoles(favourites.map((each, index) => (index === slot ? null : each)));
}

export function favouriteSourceExists(instrument: string, customs: readonly CustomInstrument[]): boolean {
  return isBuiltInInstrument(instrument) || customs.some((custom) => custom.id === instrument);
}

export function soundOfPad(source: PadSource, pad: number, customs: readonly CustomInstrument[], chord = false): PadSound | null {
  if (source.instrument !== FAVOURITES_INSTRUMENT)
    return { instrument: source.instrument, type: source.type, pad, octave: source.octave, ...voicing(source.allNotes, chord) };
  const slot = source.kit?.[pad] ?? null;
  if (!slot || !favouriteSourceExists(slot.instrument, customs)) return null;
  return { instrument: slot.instrument, type: slot.type, pad: slot.pad, octave: slot.octave, ...voicing(slot.allNotes, slot.chord) };
}
