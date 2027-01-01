export type { ProviderKeyName } from './env';
export { PROVIDER_KEY_NAMES, providerKeysSet } from './env';
export type { CallCharge, CallContext, CallGate, CallUsage, LimitDecision, RefusalCode } from './call-gate';
export { OPEN_GATE } from './call-gate';
export * from './limits/index';
export { createStorageQuotaManager, StorageCleanupError, StorageProviderError, type StorageDependencies, type StorageQuotaManager } from './storage/manager';
export { STORAGE_SCHEMA, type StoragePool } from './storage/ledger';
export { StorageQuotaError, type StorageRefusal, type StorageUsage } from './storage/quota';
export type { StorageOwner, StorageAlert, StorageLimits, StorageScope, StorageMetric } from './storage/config';
export type {
  ChatAccess,
  ChatHandler,
  ChatHandlerOptions,
  ChatIdentity,
  SystemPromptBuilder,
  SystemPromptInput,
} from './chat/create-chat-handler';
export { createChatHandler } from './chat/create-chat-handler';
export type { ChatActions } from './chat/chat-actions';
export type { NodeHandler } from './chat/node-handler';
export { toNodeHandler } from './chat/node-handler';
export type { ChatErrorCode, ChatEvent } from './chat/events';
export type { ChatLogger } from './chat/safe-log';
export type { ChainLink, ChatProvider } from './providers/chain';
export type { ModelChoice, ModelDefaults, ProviderId } from './providers/model-defaults';
export { DEFAULT_MODELS, withModelOverrides } from './providers/model-defaults';
export type { ProviderRow } from './providers/registry';
export { PROVIDER_ROWS, createProviderRows, findProviderRow } from './providers/registry';
export type { ClassifiedError, ProviderErrorCode } from './errors/classify';
export { classifyProviderError } from './errors/classify';
export { OFF_TOPIC_RULE, fenceAsData, withOffTopicRule } from './fence';
export { redactSecrets } from './redact';
export type { CardProblem, CardStep, KnowledgeCard } from './knowledge/card';
export { CardValidationError, assertCards, validateCards } from './knowledge/card';
export type { Embedder } from './knowledge/embedder';
export { MissingKeyError } from './knowledge/embedder';
export type { AiSdkEmbedderSettings, EmbeddingProviderName } from './knowledge/ai-sdk-embedder';
export { createAiSdkEmbedder } from './knowledge/ai-sdk-embedder';
export type { BuiltKnowledge, KnowledgeIndex } from './knowledge/build-index';
export { buildKnowledgeIndex } from './knowledge/build-index';
export { KNOWLEDGE_FILE_NAMES, parseKnowledgeFiles, readKnowledgeFiles, writeKnowledgeFiles } from './knowledge/index-files';
export type {
  KnowledgeMatch,
  KnowledgeSearch,
  KnowledgeSearchOptions,
  KnowledgeSearchResult,
} from './knowledge/search';
export { createKnowledgeSearch } from './knowledge/search';
export type { KnowledgeSearchSettings } from './knowledge/settings';
export { KNOWLEDGE_SEARCH_DEFAULTS } from './knowledge/settings';
export type { ApiKeyName, ServiceKeyName, ServiceUrlName } from './env';
export { SERVICE_KEY_NAMES, SERVICE_URL_NAMES } from './env';
export type { EntryProblem, KnowledgeEntry } from './knowledge/entry';
export { HOW_TO_KIND, cardToEntry, validateEntries } from './knowledge/entry';
export type { CardMatch, CardSearchOptions, KeywordFallbackReason } from './knowledge/search';
export type { EmbedErrorDetails } from './knowledge/embed-error';
export { EmbedError, SETUP_ERROR_CODES } from './knowledge/embed-error';
export type { EmbedServiceInfo, HttpEmbedder, HttpEmbedderSettings } from './knowledge/http-embedder';
export { HARRIER_QUERY_PROMPT, HTTP_EMBEDDER_DEFAULTS, createHttpEmbedder } from './knowledge/http-embedder';
export { actionToolSet } from '../actions/tool-set';
export { renderActionsPrompt } from '../actions/prompt-section';
export { checkActionRows } from '../actions/action-rows';
export { readToolCalls } from '../actions/tool-calls';
export * from './compare/index';

export const SERVER_ENTRY = '@jugaaadi/assistant/server' as const;

export type { StoredVector, VectorRow, VectorStore } from './knowledge/store';
export { createMemoryVectorStore } from './knowledge/store';
export type { PgQuery, PgVectorStoreOptions } from './knowledge/pg-store';
export { createPgVectorStore } from './knowledge/pg-store';
export type {
  KnowledgeSync,
  KnowledgeSyncEntry,
  KnowledgeSyncOptions,
  KnowledgeSyncState,
  KnowledgeSyncStatus,
  SyncTimers,
} from './knowledge/sync';
export { actionDocuments, actionSearch } from './knowledge/action-search';
export { sqliteVectors } from './knowledge/sqlite-vectors';
export { startKnowledgeSync } from './knowledge/sync';

export type { ChatCard, ChatNoticeReason, ChatSource } from '../chat-events';
export type { AnswerCard, CardAction, CardChange, CardFact, CardPicture, CardPrice, CardSteps, CardTone } from '../card-data/answer-card';
export { CARD_SCHEMA } from '../card-data/card-schema';
export type { CardsProblem } from '../card-data/read-cards';
export { checkCards } from '../card-data/read-cards';
export type { AnswerCardsOptions } from './chat/grounding/answer-cards';
export { ANSWER_CARDS_MAX, howToCard } from './chat/grounding/answer-cards';
export type { MakeCardsOptions } from '../card-data/made-cards';
export type {
  GroundingMiss,
  GroundingMissReason,
  GroundingOptions,
  GroundingSettings,
} from './chat/grounding/grounding-settings';
export { GROUNDING_DEFAULTS } from './chat/grounding/grounding-settings';
export type { ReadQuestionOptions } from '../question/read-question';
export type { KnowledgeQueryInput, QueryVector } from './knowledge/search';

export type { GroundingHandlerOptions, GroundingReplyBody } from './chat/grounding/create-grounding-handler';
export { createGroundingHandler } from './chat/grounding/create-grounding-handler';

export type { ChatAbout, ChatHistorySent, ChatNote, ChatNotePage, ChatTurnEvent, ChatUsageDetails } from '../chat-events';
export { DATA_CLOSE, DATA_MARK, FENCE_RULE, fenceBriefly } from './fence';
export type { HistoryRule, MemorySettings } from './chat/memory/memory-settings';
export { MEMORY_DEFAULTS } from './chat/memory/memory-settings';
export type { ChatMemory, MemoryOptions, TopicInput, TopicOf } from './chat/memory/create-memory';
export { createMemory, topicOf } from './chat/memory/create-memory';
export type { CacheLifetime, CacheRow } from './chat/memory/cache-rows';
export { CACHE_ROWS, findCacheRow } from './chat/memory/cache-rows';
export type { CachePrices, Decide, DecideState, Decision, FixedMarkState, HistoryWay } from './chat/memory/decide';
export { HISTORY_RULES, decide, decideHotTurns, fixedMark } from './chat/memory/decide';
export type { NoteOf, NoteTurn } from './chat/memory/note';
export { noteOf } from './chat/memory/note';
export type { SummaryOf } from './chat/memory/summary';
export { cutToQuestion, summaryOf } from './chat/memory/summary';
export { compactNotes } from './chat/memory/compact';
export type { AnswerStore, SavedAnswer } from './chat/memory/repeat-answers';
export { createMemoryAnswerStore } from './chat/memory/repeat-answers';
export type { ChatFile, ChatFileLimits, ChatFileType, FileProblem } from './chat/chat-files';
export { CHAT_FILE_DEFAULTS, readFiles } from './chat/chat-files';
export type { QuestionReading, UnclearWhy } from '../question/read-question';
export { coveredByWords, scopeAnswerRule } from './chat/grounding/create-grounding';
