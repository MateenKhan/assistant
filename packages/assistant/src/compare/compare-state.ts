import type { CompareEvent, CompareModel, ComparePart } from './compare-events';

export type CardStatus = 'waiting' | 'writing' | 'done' | 'refused' | 'failed';

export type CompareCardState = CompareModel & {
  text: string;
  credits: number | null;
  status: CardStatus;
  code?: string;
};

export type CompareState = {
  cards: readonly CompareCardState[];
  leader: string | null;
  combined: CompareCardState | null;
};

export const EMPTY_COMPARE: CompareState = { cards: [], leader: null, combined: null };

const REFUSAL_CODES: ReadonlySet<string> = new Set(['daily_limit', 'monthly_cap', 'no_credits', 'limits_unavailable']);

type CardChange = (card: CompareCardState) => CompareCardState;

function freshCard(model: CompareModel): CompareCardState {
  return { ...model, text: '', credits: null, status: 'waiting' };
}

function changeCard(state: CompareState, model: string, part: ComparePart, change: CardChange): CompareState {
  if (part === 'combined') {
    const base = state.combined?.id === model ? state.combined : freshCard(state.cards.find((card) => card.id === model) ?? { id: model, provider: '', label: model, costRank: 0 });
    return { ...state, combined: change(base) };
  }
  return { ...state, cards: state.cards.map((card) => (card.id === model ? change(card) : card)) };
}

type Reducers = { [K in CompareEvent['type']]: (state: CompareState, event: Extract<CompareEvent, { type: K }>) => CompareState };

const REDUCERS: Reducers = {
  models: (_state, event) => ({ cards: event.models.map(freshCard), leader: event.leader, combined: null }),
  start: (state, event) => changeCard(state, event.model, event.part, (card) => ({ ...card, status: 'writing' })),
  text: (state, event) => changeCard(state, event.model, event.part, (card) => ({ ...card, text: card.text + event.delta })),
  usage: (state, event) => changeCard(state, event.model, event.part, (card) => ({ ...card, credits: event.credits })),
  error: (state, event) =>
    changeCard(state, event.model, event.part, (card) => ({
      ...card,
      status: REFUSAL_CODES.has(event.code) ? 'refused' : 'failed',
      code: event.code,
    })),
  finish: (state, event) => changeCard(state, event.model, event.part, (card) => ({ ...card, status: 'done' })),
  done: (state) => state,
};

export function applyCompareEvent(state: CompareState, event: CompareEvent): CompareState {
  const reduce = REDUCERS[event.type] as ((state: CompareState, event: CompareEvent) => CompareState) | undefined;
  return reduce ? reduce(state, event) : state;
}

export function finalAnswer(state: CompareState, leader: string | null): string {
  if (state.combined?.status === 'done') return state.combined.text;
  return state.cards.find((card) => card.id === leader)?.text ?? state.cards.find((card) => card.status === 'done')?.text ?? '';
}
