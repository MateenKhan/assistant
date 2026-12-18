export interface KnowledgeSearchSettings {
  topK: number;
  minScore: number;
  relativeFloor: number;
  keywordMinScore: number;
  fusionK: number;
  fusionDepth: number;
  keywordWeight: number;
}

export interface EmbedRequestSettings {
  batchSize: number;
  retries: number;
  timeoutMs: number;
  backoffMs: number;
}

export const KNOWLEDGE_SEARCH_DEFAULTS: Readonly<KnowledgeSearchSettings> = {
  topK: 3,
  minScore: 0.35,
  relativeFloor: 0.6,
  keywordMinScore: 0.25,
  fusionK: 60,
  fusionDepth: 20,
  keywordWeight: 1,
};

export const EMBED_REQUEST_DEFAULTS: Readonly<EmbedRequestSettings> = {
  batchSize: 64,
  retries: 3,
  timeoutMs: 30_000,
  backoffMs: 500,
};
