import type { VectorStore, StoredVector } from './store';

// keep: Accept a synchronous SQLite connection without imposing a driver on other hosts.
type Database = {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...values: (string | Uint8Array)[]): unknown;
    all(model: string): unknown[];
  };
};

export function sqliteVectors(db: Database, entries: readonly { id: string; text: string }[], hash: (text: string, model: string) => string): VectorStore {
  db.exec('CREATE TABLE IF NOT EXISTS vectors(model TEXT, hash TEXT, vector BLOB NOT NULL, PRIMARY KEY(model,hash))');
  const read = db.prepare('SELECT hash, vector FROM vectors WHERE model=?');
  const put = db.prepare('INSERT OR REPLACE INTO vectors VALUES (?,?,?)');
  return {
    async rows(model) {
      const saved = new Map((read.all(model) as { hash: string; vector: Uint8Array }[]).map(row =>
        [row.hash, new Float32Array(Uint8Array.from(row.vector).buffer)] as const));
      const rows = new Map<string, StoredVector>();
      for (const entry of entries) {
        const key = hash(entry.text, model);
        const vector = saved.get(key);
        if (vector) rows.set(entry.id, { hash: key, vector });
      }
      return rows;
    },
    async put(model, rows) {
      for (const row of rows) put.run(model, row.hash, new Uint8Array(Float32Array.from(row.vector).buffer));
    },
    // keep: Hashes are shared across entries. Only return matches for the active catalogue above.
    remove: async () => undefined,
  };
}
