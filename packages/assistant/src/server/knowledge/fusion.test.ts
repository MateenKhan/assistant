import { describe, expect, it } from 'vitest';
import { fuseRankings } from './fusion';

describe('reciprocal rank fusion', () => {
  it('puts a row that both lists rank high above rows only one list has', () => {
    const fused = fuseRankings(
      [
        { hits: [{ row: 1, score: 0.9 }, { row: 2, score: 0.8 }], weight: 1 },
        { hits: [{ row: 3, score: 0.7 }, { row: 2, score: 0.6 }], weight: 1 },
      ],
      60,
    );
    expect(fused.map((hit) => hit.row)).toEqual([2, 1, 3]);
    expect(fused[0]?.score).toBeCloseTo(1 / 62 + 1 / 62);
    expect(fused[0]?.parts).toEqual([0.8, 0.6]);
    expect(fused[1]?.parts).toEqual([0.9, undefined]);
  });

  it('scales a list by its weight and keeps the earlier list first on a tie', () => {
    const tie = fuseRankings([{ hits: [{ row: 1, score: 0.5 }], weight: 1 }, { hits: [{ row: 2, score: 0.5 }], weight: 1 }], 60);
    expect(tie.map((hit) => hit.row)).toEqual([1, 2]);
    const heavy = fuseRankings([{ hits: [{ row: 1, score: 0.5 }], weight: 1 }, { hits: [{ row: 2, score: 0.5 }], weight: 2 }], 60);
    expect(heavy.map((hit) => hit.row)).toEqual([2, 1]);
  });

  it('gives nothing for empty lists', () => {
    expect(fuseRankings([{ hits: [], weight: 1 }], 60)).toEqual([]);
  });
});
