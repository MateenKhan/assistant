import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { KnowledgeIndex, KnowledgeVectors } from './build-index';
import { bytesToVectors, vectorsToBytes } from './vector-math';

export const KNOWLEDGE_FILE_NAMES = {
  index: 'knowledge-index.json',
  vectors: 'knowledge-vectors.f32',
} as const;

function isIndex(value: unknown): value is KnowledgeIndex {
  if (typeof value !== 'object' || value === null) return false;
  const index = value as Partial<KnowledgeIndex>;
  return (
    index.version === 1 &&
    typeof index.model === 'string' &&
    Number.isInteger(index.dimension) &&
    Array.isArray(index.cards) &&
    index.cards.every((entry) => typeof entry?.id === 'string' && typeof entry?.hash === 'string')
  );
}

export function parseKnowledgeFiles(indexJson: string, vectorBytes: Uint8Array): KnowledgeVectors {
  const index: unknown = JSON.parse(indexJson);
  if (!isIndex(index)) throw new Error(`${KNOWLEDGE_FILE_NAMES.index} is not a knowledge index`);
  const vectors = bytesToVectors(vectorBytes);
  const expected = index.cards.length * index.dimension;
  if (vectors.length !== expected) {
    throw new Error(`${KNOWLEDGE_FILE_NAMES.vectors} holds ${vectors.length} numbers, the index expects ${expected}`);
  }
  return { index, vectors };
}

export async function readKnowledgeFiles(dir: string): Promise<KnowledgeVectors | undefined> {
  const indexPath = join(dir, KNOWLEDGE_FILE_NAMES.index);
  const vectorPath = join(dir, KNOWLEDGE_FILE_NAMES.vectors);
  if (!existsSync(indexPath) || !existsSync(vectorPath)) return undefined;
  const [indexJson, vectorBytes] = await Promise.all([readFile(indexPath, 'utf8'), readFile(vectorPath)]);
  return parseKnowledgeFiles(indexJson, vectorBytes);
}

export async function writeKnowledgeFiles(dir: string, knowledge: KnowledgeVectors): Promise<void> {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, KNOWLEDGE_FILE_NAMES.vectors), vectorsToBytes(knowledge.vectors));
  await writeFile(join(dir, KNOWLEDGE_FILE_NAMES.index), `${JSON.stringify(knowledge.index, null, 2)}\n`, 'utf8');
}
