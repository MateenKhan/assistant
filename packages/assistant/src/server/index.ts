export type { ProviderKeyName } from './env';
export { PROVIDER_KEY_NAMES, providerKeysSet } from './env';
export type { CallCharge, CallContext, CallGate, CallUsage, LimitDecision, RefusalCode } from './call-gate';
export { OPEN_GATE } from './call-gate';
export * from './limits/index';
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
export type { ChainLink } from './providers/chain';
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
export { startKnowledgeSync } from './knowledge/sync';
