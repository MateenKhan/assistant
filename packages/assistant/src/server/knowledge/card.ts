export interface CardStep {
  text: string;
  testId?: string;
  icon?: string;
}

export interface KnowledgeCard {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  steps: { desktop: CardStep[]; phone: CardStep[] };
  testedBy?: { spec: string; date: string };
  related?: string[];
}

export interface CardProblem {
  id: string;
  field: string;
  message: string;
}

type Check = (card: Record<string, unknown>) => CardProblem['message'] | null;

const STEP_SETS = ['desktop', 'phone'] as const;
const OPTIONAL_STEP_FIELDS = ['testId', 'icon'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}

const FIELD_CHECKS: ReadonlyArray<readonly [string, Check]> = [
  ['title', (card) => (isText(card.title) ? null : 'must be a non-empty string')],
  ['summary', (card) => (isText(card.summary) ? null : 'must be a non-empty string')],
  ['keywords', (card) => (isTextList(card.keywords) ? null : 'must be a list of non-empty strings')],
  ['related', (card) => (card.related === undefined || isTextList(card.related) ? null : 'must be a list of card ids')],
  [
    'testedBy',
    (card) => {
      if (card.testedBy === undefined) return null;
      const tested = card.testedBy;
      return isRecord(tested) && isText(tested.spec) && isText(tested.date) ? null : 'must be {spec, date} strings';
    },
  ],
];

function stepProblems(id: string, steps: unknown): CardProblem[] {
  if (!isRecord(steps)) return [{ id, field: 'steps', message: 'must be {desktop, phone}' }];
  const problems: CardProblem[] = [];
  for (const set of STEP_SETS) {
    const list = steps[set];
    if (!Array.isArray(list) || list.length === 0) {
      problems.push({ id, field: `steps.${set}`, message: 'must be a non-empty list of steps' });
      continue;
    }
    list.forEach((step: unknown, index) => {
      const field = `steps.${set}[${index}]`;
      if (!isRecord(step) || !isText(step.text)) {
        problems.push({ id, field: `${field}.text`, message: 'must be a non-empty string' });
        return;
      }
      for (const optional of OPTIONAL_STEP_FIELDS) {
        if (step[optional] !== undefined && !isText(step[optional])) {
          problems.push({ id, field: `${field}.${optional}`, message: 'must be a non-empty string when given' });
        }
      }
    });
  }
  return problems;
}

export function cardProblems(value: unknown, position: number): CardProblem[] {
  if (!isRecord(value)) return [{ id: `#${position}`, field: 'card', message: 'must be an object' }];
  if (!isText(value.id)) return [{ id: `#${position}`, field: 'id', message: 'must be a non-empty string' }];
  const id = value.id;
  const problems: CardProblem[] = [];
  for (const [field, check] of FIELD_CHECKS) {
    const message = check(value);
    if (message) problems.push({ id, field, message });
  }
  problems.push(...stepProblems(id, value.steps));
  return problems;
}

function crossCardProblems(cards: Record<string, unknown>[]): CardProblem[] {
  const problems: CardProblem[] = [];
  const ids = new Set<string>();
  for (const card of cards) {
    const id = String(card.id);
    if (ids.has(id)) problems.push({ id, field: 'id', message: 'is used by more than one card' });
    ids.add(id);
  }
  for (const card of cards) {
    if (!isTextList(card.related)) continue;
    for (const related of card.related) {
      if (!ids.has(related)) problems.push({ id: String(card.id), field: 'related', message: `names unknown card "${related}"` });
    }
  }
  return problems;
}

export function validateCards(value: unknown): { cards: KnowledgeCard[]; problems: CardProblem[] } {
  if (!Array.isArray(value)) return { cards: [], problems: [{ id: '(file)', field: 'cards', message: 'must be a list of cards' }] };
  const problems = value.flatMap((card, position) => cardProblems(card, position));
  const shaped = value.filter((card): card is Record<string, unknown> => isRecord(card) && isText(card.id));
  problems.push(...crossCardProblems(shaped));
  return { cards: problems.length === 0 ? (value as KnowledgeCard[]) : [], problems };
}

export function describeProblem(problem: CardProblem): string {
  return `card "${problem.id}" field ${problem.field} ${problem.message}`;
}

export class CardValidationError extends Error {
  readonly problems: CardProblem[];

  constructor(problems: CardProblem[]) {
    super(`Invalid knowledge cards:\n${problems.map(describeProblem).join('\n')}`);
    this.name = 'CardValidationError';
    this.problems = problems;
  }
}

export function assertCards(value: unknown): KnowledgeCard[] {
  const { cards, problems } = validateCards(value);
  if (problems.length > 0) throw new CardValidationError(problems);
  return cards;
}
