import { describe, expect, it } from 'vitest';
import { createCostTable } from './cost-table';

const TABLE = createCostTable([
  { modelId: 'big-model', inputPerMillion: 3, outputPerMillion: 15 },
  { modelId: 'small-model', inputPerMillion: 0.15, outputPerMillion: 0.6 },
  { modelId: 'mid-model', inputPerMillion: 1, outputPerMillion: 5 },
]);

describe('cost table', () => {
  it('rounds up to whole credits', () => {
    expect(TABLE.creditsFor('big-model', { inputTokens: 1_000_000, outputTokens: 0 })).toBe(3);
    expect(TABLE.creditsFor('big-model', { inputTokens: 1_000_001, outputTokens: 0 })).toBe(4);
    expect(TABLE.creditsFor('big-model', { inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBe(18);
  });

  it('charges at least one credit for a call', () => {
    expect(TABLE.creditsFor('small-model', { inputTokens: 0, outputTokens: 0 })).toBe(1);
    expect(TABLE.creditsFor('small-model', { inputTokens: 10, outputTokens: 10 })).toBe(1);
  });

  it('prices an unknown model at the highest row', () => {
    const usage = { inputTokens: 2_000_000, outputTokens: 1_000_000 };
    expect(TABLE.creditsFor('brand-new-model', usage)).toBe(TABLE.creditsFor('big-model', usage));
    expect(TABLE.creditsFor('brand-new-model', usage)).toBe(21);
  });

  it('ranks models so a higher rank is costlier and an unknown model ranks highest', () => {
    expect(TABLE.costRank('small-model')).toBe(1);
    expect(TABLE.costRank('mid-model')).toBe(2);
    expect(TABLE.costRank('big-model')).toBe(3);
    expect(TABLE.costRank('brand-new-model')).toBe(3);
  });

  it('matches model ids without regard to case or spaces', () => {
    expect(TABLE.costRank(' Small-Model ')).toBe(1);
  });
});
