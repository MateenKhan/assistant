export interface Embedder {
  readonly model: string;
  embedDocuments(texts: readonly string[]): Promise<ArrayLike<number>[]>;
  embedQuery(text: string): Promise<ArrayLike<number>>;
}

export class MissingKeyError extends Error {
  constructor(keyName: string) {
    super(`${keyName} is not set, so the embedding model cannot be reached`);
    this.name = 'MissingKeyError';
  }
}
