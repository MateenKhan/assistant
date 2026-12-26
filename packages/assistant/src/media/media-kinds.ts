export type MediaKind = 'picture' | 'pdf' | 'video';

export const MEDIA_KINDS: readonly MediaKind[] = ['picture', 'pdf', 'video'];

export type ModelReads = Readonly<Record<string, readonly MediaKind[]>>;

const KIND_RULES: readonly { kind: MediaKind; fits: (type: string) => boolean }[] = [
  { kind: 'picture', fits: (type) => type.startsWith('image/') },
  { kind: 'pdf', fits: (type) => type === 'application/pdf' },
  { kind: 'video', fits: (type) => type.startsWith('video/') },
];

export function mediaKindOf(type: string): MediaKind | null {
  const plain = type.toLowerCase().split(';')[0]!.trim();
  return KIND_RULES.find((rule) => rule.fits(plain))?.kind ?? null;
}

export function mediaKindsOf(types: Iterable<string>): MediaKind[] {
  const found = new Set<MediaKind>();
  for (const type of types) {
    const kind = mediaKindOf(type);
    if (kind) found.add(kind);
  }
  return MEDIA_KINDS.filter((kind) => found.has(kind));
}

const PROVIDER_READS: Readonly<Record<string, readonly MediaKind[]>> = {
  google: ['picture', 'pdf', 'video'],
  anthropic: ['picture', 'pdf'],
  openai: ['picture', 'pdf'],
  deepseek: [],
};

export const MODEL_READS: ModelReads = {
  'deepseek-flash': ['picture'],
};

export function mediaReadBy(provider: string, model: string, own: ModelReads = {}): readonly MediaKind[] {
  if (Object.hasOwn(own, model)) return own[model]!;
  if (Object.hasOwn(MODEL_READS, model)) return MODEL_READS[model]!;
  return Object.hasOwn(PROVIDER_READS, provider) ? PROVIDER_READS[provider]! : [];
}

export function readsAll(provider: string, model: string, kinds: readonly MediaKind[], own?: ModelReads): boolean {
  if (kinds.length === 0) return true;
  const reads = mediaReadBy(provider, model, own);
  return kinds.every((kind) => reads.includes(kind));
}
