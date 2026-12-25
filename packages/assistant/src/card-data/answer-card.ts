import type { Text } from '../language/language-file';

export type CardTone = 'plain' | 'good' | 'waiting' | 'danger';

export type CardDevice = 'desktop' | 'phone';

export type CardPicture = { readonly src: string; readonly alt?: Text };

export type CardPrice = {
  readonly amount: number;
  readonly currency: string;
  readonly was?: number;
  readonly per?: Text;
};

export type CardFact = { readonly label: Text; readonly value: Text };

export type CardChange = { readonly label: Text; readonly before?: Text; readonly after: Text };

export type CardSteps = readonly Text[] | { readonly desktop: readonly Text[]; readonly phone: readonly Text[] };

export type CardAction = {
  readonly id: string;
  readonly label: Text;
  readonly icon?: string;
  readonly main?: boolean;
  readonly ask?: Text;
  readonly link?: string;
  readonly data?: unknown;
};

export type AnswerCard = {
  readonly id: string;
  readonly kind?: string;
  readonly tone?: CardTone;
  readonly tag?: Text;
  readonly title: Text;
  readonly trail?: readonly Text[];
  readonly text?: Text;
  readonly note?: Text;
  readonly picture?: CardPicture;
  readonly price?: CardPrice;
  readonly facts?: readonly CardFact[];
  readonly changes?: readonly CardChange[];
  readonly steps?: CardSteps;
  readonly link?: string;
  readonly actions?: readonly CardAction[];
  readonly data?: unknown;
};
