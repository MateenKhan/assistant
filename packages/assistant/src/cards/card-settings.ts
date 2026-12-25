export const CARD_PARTS = ['picture', 'tag', 'title', 'trail', 'price', 'text', 'changes', 'facts', 'steps', 'note', 'actions'] as const;

export type CardPart = (typeof CARD_PARTS)[number];

export type CardLayout = 'list' | 'grid';

export type CardSettings = {
  readonly layout: CardLayout;
  readonly parts: readonly CardPart[];
  readonly maxShown: number;
  readonly steps: 'open' | 'folded';
  readonly linksOpen: 'new-tab' | 'same-tab';
  readonly locale: string | null;
};

export type CardSettingsInput = Partial<CardSettings>;

export const CARD_DEFAULTS: CardSettings = {
  layout: 'list',
  parts: CARD_PARTS,
  maxShown: 4,
  steps: 'folded',
  linksOpen: 'new-tab',
  locale: null,
};

export function resolveCardSettings(input: CardSettingsInput = {}): CardSettings {
  const given = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  return { ...CARD_DEFAULTS, ...given };
}
