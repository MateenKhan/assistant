import type { Embedder } from '../../knowledge/embedder';
import { cosineToUnit } from '../../knowledge/vector-math';

export interface OffTopicCheck {
  bestScore(question: Float32Array): Promise<number | null>;
}

export type ExampleKind = 'document' | 'query';

function embedExamples(model: Embedder, examples: readonly string[], kind: ExampleKind): Promise<ArrayLike<number>[]> {
  if (kind === 'document') return model.embedDocuments(examples);
  return Promise.all(examples.map((example) => model.embedQuery(example)));
}

export function createOffTopicCheck(examples: readonly string[], embedder: Embedder | undefined, kind: ExampleKind = 'document'): OffTopicCheck {
  let cached: Promise<ArrayLike<number>[]> | null = null;
  const vectors = (model: Embedder): Promise<ArrayLike<number>[]> => {
    if (!cached) {
      const pending = Promise.resolve().then(() => embedExamples(model, examples, kind));
      cached = pending;
      pending.catch(() => {
        if (cached === pending) cached = null;
      });
    }
    return cached;
  };
  return {
    async bestScore(question) {
      if (!embedder || examples.length === 0) return null;
      let rows: ArrayLike<number>[];
      try {
        rows = await vectors(embedder);
      } catch {
        return null;
      }
      let best: number | null = null;
      for (const row of rows) {
        if (row.length !== question.length) continue;
        const score = cosineToUnit(row, question);
        if (best === null || score > best) best = score;
      }
      return best;
    },
  };
}
