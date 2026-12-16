import { describe, expect, it } from 'vitest';

import { createPgVectorStore, parseVectorLiteral, vectorLiteral } from './pg-store';
import type { PgQuery } from './pg-store';

interface Recorded {
  sql: string;
  params: unknown[];
}

function fakeQuery(answer: (sql: string, params: unknown[]) => Record<string, unknown>[] = () => []): PgQuery & { log: Recorded[] } {
  const log: Recorded[] = [];
  const query = async (sql: string, params: unknown[]) => {
    log.push({ sql, params });
    return { rows: answer(sql, params) };
  };
  return Object.assign(query, { log });
}

const AWKWARD = Float32Array.from([0, -0.5, 1e-30, 3.4e38, -1.25, Math.PI, 1 / 3, 0.1, -7.006492321624085e-45]);

describe('the PostgreSQL vector store', () => {
  it('creates the table once, on first use, and never drops it', async () => {
    const query = fakeQuery();
    const store = createPgVectorStore({ query });
    expect(query.log).toHaveLength(0);
    await store.rows('m');
    await store.put('m', [{ id: 'a', hash: 'h', vector: [1, 2] }]);
    await store.remove('m', ['a']);
    await store.rows('m');
    const creates = query.log.filter((entry) => /create table/i.test(entry.sql));
    expect(creates).toHaveLength(1);
    expect(creates[0]?.sql).toMatch(/create table if not exists assistant_vectors/i);
    expect(creates[0]?.sql).toMatch(/primary key \(model, id\)/i);
    expect(creates[0]?.sql).toMatch(/updated_at timestamptz not null default now\(\)/i);
    expect(query.log.findIndex((entry) => /create table/i.test(entry.sql))).toBeLessThan(query.log.findIndex((entry) => /select/i.test(entry.sql)));
    expect(query.log.some((entry) => /drop/i.test(entry.sql))).toBe(false);
  });

  it('tries to create the table again when the first try failed', async () => {
    let fail = true;
    const log: string[] = [];
    const query: PgQuery = async (sql) => {
      log.push(sql);
      if (fail && /create table/i.test(sql)) throw new Error('database is starting up');
      return { rows: [] };
    };
    const store = createPgVectorStore({ query });
    await expect(store.rows('m')).rejects.toThrow('database is starting up');
    fail = false;
    await store.rows('m');
    expect(log.filter((sql) => /create table/i.test(sql))).toHaveLength(2);
  });

  it('round-trips a vector through the pgvector text literal exactly', async () => {
    let saved: unknown;
    const query = fakeQuery((sql, params) => {
      if (/insert/i.test(sql)) saved = params[3];
      if (/select/i.test(sql)) return [{ id: 'card', hash: 'h1', vector: saved }];
      return [];
    });
    const store = createPgVectorStore({ query });
    await store.put('m', [{ id: 'card', hash: 'h1', vector: AWKWARD }]);
    expect(typeof saved).toBe('string');
    expect(saved).toMatch(/^\[[^\]]+\]$/);
    const rows = await store.rows('m');
    const row = rows.get('card');
    expect(row?.hash).toBe('h1');
    expect(row?.vector).toBeInstanceOf(Float32Array);
    expect(Array.from(row?.vector ?? [])).toEqual(Array.from(AWKWARD));
    expect(query.log.find((entry) => /select/i.test(entry.sql))?.sql).toMatch(/vector::text/i);
  });

  it('reads the literal pgvector prints back', () => {
    expect(Array.from(parseVectorLiteral('[1,-2.5,3e-05,3.4e+38]'))).toEqual(Array.from(Float32Array.from([1, -2.5, 3e-5, 3.4e38])));
    expect(vectorLiteral([1, 0.5, -2])).toBe('[1,0.5,-2]');
    expect(() => vectorLiteral([1, Number.NaN])).toThrow();
    expect(() => parseVectorLiteral('not a vector')).toThrow();
  });

  it('refuses a table name that is not a plain lowercase identifier', () => {
    const query = fakeQuery();
    for (const table of ['x; drop table y', 'Vectors', '1abc', 'a-b', 'public.vectors', '', 'a b']) {
      expect(() => createPgVectorStore({ query, table })).toThrow();
    }
    expect(() => createPgVectorStore({ query, table: 'zelva_help_vectors' })).not.toThrow();
  });

  it('uses the table it is given', async () => {
    const query = fakeQuery();
    const store = createPgVectorStore({ query, table: 'zelva_help_vectors' });
    await store.put('m', [{ id: 'a', hash: 'h', vector: [1] }]);
    const tableStatements = query.log.filter((entry) => !/create extension/i.test(entry.sql));
    expect(tableStatements).toHaveLength(2);
    expect(tableStatements.every((entry) => entry.sql.includes('zelva_help_vectors'))).toBe(true);
    expect(query.log.some((entry) => entry.sql.includes('assistant_vectors'))).toBe(false);
  });

  it('upserts with ON CONFLICT and never puts a value into the SQL text', async () => {
    const model = 'model-qz7';
    const rows = [
      { id: 'id-qz1', hash: 'hash-qz1', vector: [0.123456, 7.5] },
      { id: "id-qz2'); drop table x; --", hash: 'hash-qz2', vector: [0.654321, 8.25] },
    ];
    const query = fakeQuery((sql) => (/select/i.test(sql) ? [{ id: 'id-qz1', hash: 'hash-qz1', vector: '[0.123456,7.5]' }] : []));
    const store = createPgVectorStore({ query });
    await store.rows(model);
    await store.put(model, rows);
    await store.remove(model, ['id-qz1', 'id-qz3']);
    const insert = query.log.find((entry) => /insert/i.test(entry.sql));
    expect(insert?.sql).toMatch(/on conflict \(model, id\) do update/i);
    expect(insert?.params).toEqual([model, 'id-qz1', 'hash-qz1', '[0.123456,7.5]', 'id-qz2\'); drop table x; --', 'hash-qz2', '[0.654321,8.25]']);
    const remove = query.log.find((entry) => /delete/i.test(entry.sql));
    expect(remove?.params).toEqual([model, 'id-qz1', 'id-qz3']);
    const values = ['qz', '0.123456', '0.654321', '8.25', '7.5'];
    for (const entry of query.log) {
      for (const value of values) expect(entry.sql).not.toContain(value);
    }
    expect(query.log.filter((entry) => entry.params.length > 0)).toHaveLength(3);
  });

  it('sends nothing to write when there is nothing to put or remove', async () => {
    const query = fakeQuery();
    const store = createPgVectorStore({ query });
    await store.put('m', []);
    await store.remove('m', []);
    expect(query.log.filter((entry) => /insert|delete/i.test(entry.sql))).toHaveLength(0);
  });
});
