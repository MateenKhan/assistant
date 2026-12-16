import type { Embedder } from './embedder';
import { wordsOf } from './words';

export interface FakeEmbedderOptions {
  dimension?: number;
  model?: string;
}

const DEFAULT_DIMENSION = 256;

function bucketOf(word: string, dimension: number): number {
  let hash = 2166136261;
  for (let i = 0; i < word.length; i += 1) hash = Math.imul(hash ^ word.charCodeAt(i), 16777619);
  return (hash >>> 0) % dimension;
}

export function createFakeEmbedder(options: FakeEmbedderOptions = {}): Embedder & { calls: string[][] } {
  const dimension = options.dimension ?? DEFAULT_DIMENSION;
  const embed = (text: string): Float32Array => {
    const vector = new Float32Array(dimension);
    for (const word of wordsOf(text)) vector[bucketOf(word, dimension)] = (vector[bucketOf(word, dimension)] ?? 0) + 1;
    return vector;
  };
  const calls: string[][] = [];
  return {
    model: options.model ?? `fake-words-${dimension}`,
    calls,
    async embedDocuments(texts) {
      calls.push([...texts]);
      return texts.map(embed);
    },
    async embedQuery(text) {
      return embed(text);
    },
  };
}
