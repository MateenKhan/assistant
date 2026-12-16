import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CardValidationError, assertCards, validateCards } from './card';
import { runEmbedCli } from './embed-cli';
import { createFakeEmbedder } from './fake-embedder';
import { TEST_CARDS } from './test-cards';

describe('card validation', () => {
  it('accepts well-formed cards', () => {
    expect(assertCards(TEST_CARDS)).toHaveLength(3);
  });

  it('names the card id and the field that is wrong', () => {
    const broken = [{ ...TEST_CARDS[0], id: 'bad-card', steps: { desktop: [{ text: 'ok' }], phone: [{ text: '' }] } }];
    const { problems } = validateCards(broken);
    expect(problems).toEqual([{ id: 'bad-card', field: 'steps.phone[0].text', message: 'must be a non-empty string' }]);
    expect(() => assertCards(broken)).toThrow(CardValidationError);
    expect(() => assertCards(broken)).toThrow('card "bad-card" field steps.phone[0].text');
  });

  it('reports missing keywords, unknown related ids and duplicate ids', () => {
    const [first, second] = TEST_CARDS;
    const cards = [
      { ...first, keywords: 'shelf' },
      { ...second, related: ['nowhere'] },
      { ...second },
    ];
    const fields = validateCards(cards).problems.map((problem) => `${problem.id}:${problem.field}`);
    expect(fields).toEqual(['add-shelf:keywords', 'change-colour:id', 'change-colour:related']);
  });

  it('fails the build with the card id and field, and writes nothing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cards-'));
    try {
      const file = join(dir, 'cards.json');
      await writeFile(file, JSON.stringify([{ ...TEST_CARDS[0], id: 'bad-card', title: '' }]), 'utf8');
      const errors: string[] = [];
      const embedder = createFakeEmbedder();
      const code = await runEmbedCli(['--cards', file, '--out', join(dir, 'out')], {
        log: () => undefined,
        error: (line) => errors.push(line),
        createEmbedder: () => embedder,
      });
      expect(code).toBe(1);
      expect(errors.join('\n')).toContain('card "bad-card" field title');
      expect(embedder.calls).toHaveLength(0);
      expect(existsSync(join(dir, 'out'))).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('builds the index files from a valid cards file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cards-'));
    try {
      const file = join(dir, 'cards.json');
      await writeFile(file, JSON.stringify(TEST_CARDS), 'utf8');
      const lines: string[] = [];
      const io = { log: (line: string) => lines.push(line), error: (line: string) => lines.push(line), createEmbedder: () => createFakeEmbedder() };
      expect(await runEmbedCli(['--cards', file, '--out', join(dir, 'out')], io)).toBe(0);
      expect(await runEmbedCli(['--cards', file, '--out', join(dir, 'out')], io)).toBe(0);
      expect(lines).toEqual([
        '3 cards: 3 embedded, 0 unchanged, 256 dimensions, model fake-words-256',
        '3 cards: 0 embedded, 3 unchanged, 256 dimensions, model fake-words-256',
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
