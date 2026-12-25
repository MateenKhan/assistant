import type { SchemaNode } from '../browser/chats/chat-schema';
import { schemaProblems } from '../browser/chats/schema-read';
import type { AnswerCard } from './answer-card';
import { cardLink, cardPicture } from './card-links';
import { CARD_SCHEMA } from './card-schema';

export type CardsProblem = { readonly id: string; readonly problem: string };

function withoutUnknownRule(node: SchemaNode): SchemaNode {
  const { additionalProperties, properties, items, ...rest } = node;
  return {
    ...rest,
    ...(typeof additionalProperties === 'object' ? { additionalProperties } : {}),
    ...(properties ? { properties: Object.fromEntries(Object.entries(properties).map(([key, child]) => [key, withoutUnknownRule(child)])) } : {}),
    ...(items ? { items: withoutUnknownRule(items) } : {}),
  };
}

const DRAWABLE = withoutUnknownRule(CARD_SCHEMA);

function nameOf(value: unknown, position: number): string {
  const id = typeof value === 'object' && value !== null ? (value as { id?: unknown }).id : undefined;
  return typeof id === 'string' && id !== '' ? id : `#${position}`;
}

function addressProblems(card: AnswerCard): string[] {
  const links = [
    ['link', card.link] as const,
    ...(card.actions ?? []).map((action) => [`actions.${action.id}.link`, action.link] as const),
  ];
  const problems = links.filter(([, link]) => link !== undefined && cardLink(link) === null).map(([path]) => `card.${path} is not an address a card may open`);
  if (card.picture && cardPicture(card.picture.src) === null) problems.push('card.picture.src is not a picture a card may show');
  return problems;
}

function repeatedIds(value: readonly unknown[]): CardsProblem[] {
  const seen = new Set<string>();
  return value.flatMap((card, position) => {
    const id = nameOf(card, position);
    if (seen.has(id)) return [{ id, problem: 'card.id is used by more than one card' }];
    seen.add(id);
    return [];
  });
}

export function checkCards(value: unknown): CardsProblem[] {
  if (!Array.isArray(value)) return [{ id: '(cards)', problem: 'cards must be a list' }];
  const each = value.flatMap((card: unknown, position) => {
    const shape = schemaProblems(CARD_SCHEMA, card).map((problem) => problem.replace(/^(?:file|(?=\.))/, 'card'));
    const problems = shape.length > 0 ? shape : addressProblems(card as AnswerCard);
    return problems.map((problem) => ({ id: nameOf(card, position), problem }));
  });
  return [...each, ...repeatedIds(value)];
}

export function drawableCards(value: unknown): AnswerCard[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((card: unknown): card is AnswerCard => {
    if (schemaProblems(DRAWABLE, card, 1).length > 0) return false;
    const { id } = card as AnswerCard;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
