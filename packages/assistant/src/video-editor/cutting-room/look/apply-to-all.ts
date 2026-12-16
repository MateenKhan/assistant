import { clampLook, type Look } from './look';

export type HasLook = { readonly look?: Look };

export function applyLookToAll<Piece extends HasLook>(pieces: readonly Piece[], look: Look): (Piece & { look: Look })[] {
  const source = clampLook(look);
  return pieces.map((piece) => ({ ...piece, look: { ...source } }));
}
