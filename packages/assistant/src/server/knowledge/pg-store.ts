import type { StoredVector, VectorRow, VectorStore } from './store';

export type PgQuery = (sql: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export interface PgVectorStoreOptions {
  query: PgQuery;
  table?: string;
}

const DEFAULT_TABLE = 'assistant_vectors';
const TABLE_NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;
const ROWS_PER_STATEMENT = 500;
const IDS_PER_STATEMENT = 1000;

export function vectorLiteral(vector: ArrayLike<number>): string {
  const parts: string[] = [];
  for (let i = 0; i < vector.length; i += 1) {
    const value = vector[i] ?? Number.NaN;
    if (!Number.isFinite(value)) throw new Error(`vector value ${i} is not a finite number`);
    parts.push(String(value));
  }
  return `[${parts.join(',')}]`;
}

export function parseVectorLiteral(text: unknown): Float32Array {
  if (typeof text !== 'string' || !text.startsWith('[') || !text.endsWith(']')) throw new Error('the stored vector is not a pgvector literal');
  const body = text.slice(1, -1).trim();
  if (body === '') return new Float32Array(0);
  const values = body.split(',').map(Number);
  if (values.some((value) => !Number.isFinite(value))) throw new Error('the stored vector holds a value that is not a number');
  return Float32Array.from(values);
}

function inChunks<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

function lastById(rows: readonly VectorRow[]): VectorRow[] {
  const byId = new Map<string, VectorRow>();
  for (const row of rows) byId.set(row.id, row);
  return [...byId.values()];
}

export function createPgVectorStore(options: PgVectorStoreOptions): VectorStore {
  const table = options.table ?? DEFAULT_TABLE;
  if (!TABLE_NAME_PATTERN.test(table)) throw new Error('the vector table name must be lowercase letters, digits and underscores, starting with a letter or underscore');
  const { query } = options;
  let ready: Promise<void> | undefined;

  const createTable = async (): Promise<void> => {
    await query('CREATE EXTENSION IF NOT EXISTS vector', []);
    await query(
      `CREATE TABLE IF NOT EXISTS ${table} (model text NOT NULL, id text NOT NULL, hash text NOT NULL, vector vector NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (model, id))`,
      [],
    );
  };

  const ensureTable = (): Promise<void> => {
    ready ??= createTable().catch((error: unknown) => {
      ready = undefined;
      throw error;
    });
    return ready;
  };

  const insertChunk = async (model: string, rows: readonly VectorRow[]): Promise<void> => {
    const params: unknown[] = [model];
    const tuples = rows.map((row) => {
      params.push(row.id, row.hash, vectorLiteral(row.vector));
      const at = params.length;
      return `($1, $${at - 2}, $${at - 1}, $${at}::vector)`;
    });
    await query(
      `INSERT INTO ${table} (model, id, hash, vector) VALUES ${tuples.join(', ')} ON CONFLICT (model, id) DO UPDATE SET hash = EXCLUDED.hash, vector = EXCLUDED.vector, updated_at = now()`,
      params,
    );
  };

  const deleteChunk = async (model: string, ids: readonly string[]): Promise<void> => {
    const marks = ids.map((_, i) => `$${i + 2}`).join(', ');
    await query(`DELETE FROM ${table} WHERE model = $1 AND id IN (${marks})`, [model, ...ids]);
  };

  return {
    async rows(model) {
      await ensureTable();
      const result = await query(`SELECT id, hash, vector::text AS vector FROM ${table} WHERE model = $1`, [model]);
      const rows = new Map<string, StoredVector>();
      for (const row of result.rows) rows.set(String(row.id), { hash: String(row.hash), vector: parseVectorLiteral(row.vector) });
      return rows;
    },
    async put(model, rows) {
      if (rows.length === 0) return;
      await ensureTable();
      for (const chunk of inChunks(lastById(rows), ROWS_PER_STATEMENT)) await insertChunk(model, chunk);
    },
    async remove(model, ids) {
      if (ids.length === 0) return;
      await ensureTable();
      for (const chunk of inChunks([...new Set(ids)], IDS_PER_STATEMENT)) await deleteChunk(model, chunk);
    },
  };
}
