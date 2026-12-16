import { readFile } from 'node:fs/promises';

import { createAiSdkEmbedder, isEmbeddingProviderName, type AiSdkEmbedderSettings } from './ai-sdk-embedder';
import { buildKnowledgeIndex } from './build-index';
import { CardValidationError, assertCards } from './card';
import type { Embedder } from './embedder';
import { readKnowledgeFiles, writeKnowledgeFiles } from './index-files';

export interface EmbedCliArgs {
  cards: string;
  out: string;
  settings: Partial<AiSdkEmbedderSettings>;
}

export interface EmbedCliIo {
  log(line: string): void;
  error(line: string): void;
  createEmbedder(settings: Partial<AiSdkEmbedderSettings>): Embedder | undefined;
}

const USAGE = 'usage: assistant-embed --cards <file.json> --out <dir> [--provider google|openai] [--model <id>] [--batch <n>] [--retries <n>] [--timeout <ms>]';

const NUMBER_FLAGS = { '--batch': 'batchSize', '--retries': 'retries', '--timeout': 'timeoutMs' } as const;

function flagValues(argv: readonly string[]): Map<string, string> {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i] ?? '';
    const value = argv[i + 1];
    if (!flag.startsWith('--') || value === undefined || value.startsWith('--')) throw new Error(`${flag} needs a value`);
    values.set(flag, value);
    i += 1;
  }
  return values;
}

export function parseEmbedArgs(argv: readonly string[]): EmbedCliArgs {
  const values = flagValues(argv);
  const cards = values.get('--cards');
  const out = values.get('--out');
  if (!cards || !out) throw new Error('--cards and --out are required');
  const settings: Partial<AiSdkEmbedderSettings> = {};
  const provider = values.get('--provider');
  if (provider !== undefined) {
    if (!isEmbeddingProviderName(provider)) throw new Error(`unknown provider "${provider}"`);
    settings.provider = provider;
  }
  const model = values.get('--model');
  if (model !== undefined) settings.model = model;
  for (const [flag, field] of Object.entries(NUMBER_FLAGS)) {
    const raw = values.get(flag);
    if (raw === undefined) continue;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${flag} must be a number, got "${raw}"`);
    settings[field] = parsed;
  }
  return { cards, out, settings };
}

const DEFAULT_IO: EmbedCliIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  createEmbedder: createAiSdkEmbedder,
};

export async function runEmbedCli(argv: readonly string[], io: EmbedCliIo = DEFAULT_IO): Promise<number> {
  try {
    const args = parseEmbedArgs(argv);
    const cards = assertCards(JSON.parse(await readFile(args.cards, 'utf8')));
    const embedder = io.createEmbedder(args.settings);
    if (!embedder) {
      io.error('No key is set for the embedding provider. Set it in the environment and run again.');
      return 1;
    }
    const previous = await readKnowledgeFiles(args.out).catch(() => undefined);
    const built = await buildKnowledgeIndex(cards, embedder, previous);
    await writeKnowledgeFiles(args.out, built);
    io.log(`${cards.length} cards: ${built.embedded} embedded, ${built.reused} unchanged, ${built.index.dimension} dimensions, model ${built.index.model}`);
    return 0;
  } catch (error) {
    if (error instanceof CardValidationError) {
      io.error(error.message);
      return 1;
    }
    io.error(error instanceof Error ? error.message : String(error));
    io.error(USAGE);
    return 1;
  }
}
