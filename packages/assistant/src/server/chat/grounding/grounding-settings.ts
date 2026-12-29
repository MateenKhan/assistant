import type { ReadQuestionOptions } from '../../../question/read-question';
import type { Embedder } from '../../knowledge/embedder';
import type { KnowledgeEntry } from '../../knowledge/entry';
import type { AnswerCardsOptions } from './answer-cards';
import type { KnowledgeMatch, KnowledgeSearch } from '../../knowledge/search';

export interface GroundingSettings {
  maxChars: number;
  repeatWindowMs: number;
  burstPerMinute: number;
  answerTopK: number;
  offTopicMargin: number;
  offTopicFloor: number;
  maxOutputTokens: number;
  strongMatch: number;
  unsureFloor: number;
  closestFloor: number;
  wordFloor: number;
  pinnedCover: number;
  maxPinned: number;
  askBackOptions: number;
}

export const GROUNDING_DEFAULTS: Readonly<GroundingSettings> = {
  maxChars: 2000,
  repeatWindowMs: 60_000,
  burstPerMinute: 5,
  answerTopK: 4,
  offTopicMargin: 0.05,
  offTopicFloor: 0,
  maxOutputTokens: 600,
  strongMatch: 2,
  unsureFloor: 0.5,
  closestFloor: 0,
  wordFloor: 0,
  pinnedCover: 0.5,
  maxPinned: 3,
  askBackOptions: 3,
};

export type GroundingMissReason = 'not_found' | 'off_topic';

export interface GroundingMiss {
  question: string;
  reason: GroundingMissReason;
  closest: { id: string; title: string; score: number }[];
  query?: string;
}

export interface GroundingOptions {
  actionSearch?: (query: Float32Array) => string[];
  search: KnowledgeSearch;
  embedder?: Embedder;
  appName: string;
  offTopicExamples?: string[];
  offTopicExamplesAs?: 'document' | 'query';
  exampleQuestions?: string[];
  settings?: Partial<GroundingSettings>;
  onMiss?: (miss: GroundingMiss) => void;
  suggest?: (question: string, closest: readonly KnowledgeMatch[]) => Promise<readonly string[]> | readonly string[];
  readQuestion?: ReadQuestionOptions;
  scope?: string;
  askBack?: boolean;
  pinned?: (ref: string) => readonly KnowledgeEntry[] | Promise<readonly KnowledgeEntry[]>;
  covers?: (question: string, entries: readonly KnowledgeEntry[]) => boolean;
  answerCards?: AnswerCardsOptions;
}
