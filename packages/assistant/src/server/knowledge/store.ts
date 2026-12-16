export interface StoredVector {
  hash: string;
  vector: Float32Array;
}

export interface VectorRow {
  id: string;
  hash: string;
  vector: ArrayLike<number>;
}

export interface VectorStore {
  rows(model: string): Promise<Map<string, StoredVector>>;
  put(model: string, rows: readonly VectorRow[]): Promise<void>;
  remove(model: string, ids: readonly string[]): Promise<void>;
}

export function createMemoryVectorStore(): VectorStore {
  const models = new Map<string, Map<string, StoredVector>>();
  const modelRows = (model: string): Map<string, StoredVector> => {
    let rows = models.get(model);
    if (!rows) {
      rows = new Map();
      models.set(model, rows);
    }
    return rows;
  };
  return {
    async rows(model) {
      const copy = new Map<string, StoredVector>();
      for (const [id, row] of models.get(model) ?? []) copy.set(id, { hash: row.hash, vector: Float32Array.from(row.vector) });
      return copy;
    },
    async put(model, rows) {
      const target = modelRows(model);
      for (const row of rows) target.set(row.id, { hash: row.hash, vector: Float32Array.from(row.vector) });
    },
    async remove(model, ids) {
      const target = models.get(model);
      if (!target) return;
      for (const id of ids) target.delete(id);
    },
  };
}
