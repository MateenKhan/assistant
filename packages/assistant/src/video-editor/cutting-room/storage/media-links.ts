const held = new Set<string>();

export function makeMediaLink(blob: Blob): string {
  const link = URL.createObjectURL(blob);
  held.add(link);
  return link;
}

export function freeMediaLink(link: string): void {
  held.delete(link);
  URL.revokeObjectURL(link);
}

export function freeAllMediaLinks(): void {
  for (const link of held) URL.revokeObjectURL(link);
  held.clear();
}

export function heldMediaLinks(): number {
  return held.size;
}
