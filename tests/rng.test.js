import { describe, expect, it } from 'vitest';
import { between, chance, defaultRng, floatBetween, pickWeighted, seeded, shuffle } from '../src/util/rng.js';

/** Draws n values from a fresh source. */
const draw = (rng, n) => Array.from({ length: n }, () => rng());

describe('seeded', () => {
  it('gives the same sequence for the same seed', () => {
    expect(draw(seeded(42), 20)).toEqual(draw(seeded(42), 20));
  });

  it('gives different sequences for different seeds', () => {
    expect(draw(seeded(1), 5)).not.toEqual(draw(seeded(2), 5));
  });

  it('stays in [0, 1)', () => {
    for (const v of draw(seeded(7), 10000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('defaults to seed 1', () => {
    expect(draw(seeded(), 3)).toEqual(draw(seeded(1), 3));
  });
});

describe('defaultRng', () => {
  it('is Math.random', () => {
    expect(defaultRng).toBe(Math.random);
  });
});

describe('between', () => {
  it('includes both ends and nothing outside them', () => {
    const rng = seeded(3);
    const seen = new Set();
    for (let i = 0; i < 2000; i++) seen.add(between(rng, -2, 2));
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
  });

  it('maps the extremes of the source onto min and max', () => {
    expect(between(() => 0, 5, 9)).toBe(5);
    expect(between(() => 0.999999, 5, 9)).toBe(9);
  });
});

describe('floatBetween', () => {
  it('stays in [min, max)', () => {
    const rng = seeded(4);
    for (let i = 0; i < 1000; i++) {
      const v = floatBetween(rng, 0.6, 1.4);
      expect(v).toBeGreaterThanOrEqual(0.6);
      expect(v).toBeLessThan(1.4);
    }
  });
});

describe('chance', () => {
  it('is never true at 0 and always true at 1', () => {
    const rng = seeded(5);
    for (let i = 0; i < 100; i++) {
      expect(chance(rng, 0)).toBe(false);
      expect(chance(rng, 1)).toBe(true);
    }
  });

  it('hits about p of the time', () => {
    const rng = seeded(6);
    let hits = 0;
    for (let i = 0; i < 10000; i++) if (chance(rng, 0.3)) hits++;
    expect(hits / 10000).toBeCloseTo(0.3, 1);
  });
});

describe('pickWeighted', () => {
  const items = [
    { id: 'a', w: 1 },
    { id: 'b', w: 0 },
    { id: 'c', w: 3 },
  ];
  /** @param {import('../src/util/rng.js').Rng} rng */
  const pick = (rng) => pickWeighted(rng, items, (it) => it.w).id;

  it('picks in proportion to the weights', () => {
    const rng = seeded(8);
    const counts = { a: 0, b: 0, c: 0 };
    const n = 10000;
    for (let i = 0; i < n; i++) counts[pick(rng)]++;
    expect(Math.abs(counts.a / n - 0.25)).toBeLessThan(0.02);
    expect(Math.abs(counts.c / n - 0.75)).toBeLessThan(0.02);
  });

  it('never picks a zero weight', () => {
    expect(pick(() => 0.25)).toBe('c');
    const rng = seeded(9);
    for (let i = 0; i < 1000; i++) expect(pick(rng)).not.toBe('b');
  });

  it('returns the last positive item if rounding runs past the end', () => {
    expect(pick(() => 1)).toBe('c');
  });

  it('returns undefined for no items or no positive weight', () => {
    expect(pickWeighted(seeded(), [], (/** @type {{ w: number }} */ it) => it.w)).toBeUndefined();
    expect(pickWeighted(seeded(), [{ w: 0 }], (it) => it.w)).toBeUndefined();
  });
});

describe('shuffle', () => {
  it('returns a permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(seeded(10), input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });

  it('is repeatable with a seed', () => {
    expect(shuffle(seeded(11), [1, 2, 3, 4, 5])).toEqual(shuffle(seeded(11), [1, 2, 3, 4, 5]));
  });
});
