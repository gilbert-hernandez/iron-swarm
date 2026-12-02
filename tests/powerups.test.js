import { describe, expect, it } from 'vitest';
import { POWERUPS } from '../src/config.js';
import {
  KINDS,
  SPREAD_AFTER_DEATH,
  carrierChance,
  collectSpread,
  pickCarriers,
  rollDrop,
} from '../src/rules/powerups.js';
import { seeded } from '../src/util/rng.js';

describe('power-up config matches the powerups spec', () => {
  it('has spread and 1UP at 50/50, five spread levels, +1,000 for MAX POWER', () => {
    expect(KINDS).toEqual(['spread', 'life']);
    expect(POWERUPS.drops).toEqual({ spread: 50, life: 50 });
    expect(POWERUPS.spread.map((v) => v.length)).toEqual([1, 2, 3, 4, 5]);
    expect(POWERUPS.maxBonus).toBe(1000);
    expect(POWERUPS.labels.spread).toEqual(['TWIN SHOT', 'SPREAD SHOT', 'SPREAD 3', 'MAX SPREAD']);
  });
});

describe('carrierChance', () => {
  it('is 40 % in loop 1, 50 % in loop 2 and 60 % from loop 3', () => {
    expect([1, 2, 3, 4, 7].map((l) => carrierChance(l))).toEqual([0.4, 0.5, 0.6, 0.6, 0.6]);
  });

  it('uses the table it is given', () => {
    expect(carrierChance(2, [0.1, 0.2])).toBe(0.2);
    expect(carrierChance(9, [0.1, 0.2])).toBe(0.2);
  });
});

describe('pickCarriers', () => {
  it('picks zero or one carrier, always in range', () => {
    const rng = seeded(21);
    for (let i = 0; i < 2000; i++) {
      const total = 1 + (i % 40);
      const set = pickCarriers(total, 0.6, rng);
      expect(set.size).toBeLessThanOrEqual(1);
      for (const idx of set) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(total);
        expect(Number.isInteger(idx)).toBe(true);
      }
    }
  });

  it('picks none for a wave with no enemies', () => {
    expect(pickCarriers(0, 1, seeded()).size).toBe(0);
  });

  it('gives a wave a carrier about as often as the chance', () => {
    const rng = seeded(22);
    let waves = 0;
    for (let i = 0; i < 10000; i++) waves += pickCarriers(36, 0.4, rng).size;
    expect(Math.abs(waves / 10000 - 0.4)).toBeLessThan(0.02);
  });

  it('can pick every spawn index', () => {
    const rng = seeded(23);
    const seen = new Set();
    for (let i = 0; i < 2000; i++) for (const idx of pickCarriers(8, 1, rng)) seen.add(idx);
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('is repeatable with a seed', () => {
    const run = (seed) => {
      const rng = seeded(seed);
      return Array.from({ length: 20 }, () => [...pickCarriers(30, 0.5, rng)]);
    };
    expect(run(5)).toEqual(run(5));
  });
});

describe('rollDrop', () => {
  it('drops spread and 1UP about half the time each', () => {
    const rng = seeded(24);
    let spread = 0;
    for (let i = 0; i < 10000; i++) if (rollDrop(rng) === 'spread') spread++;
    expect(Math.abs(spread / 10000 - 0.5)).toBeLessThan(0.02);
  });

  it('follows the weights it is given', () => {
    const rng = seeded(25);
    for (let i = 0; i < 200; i++) expect(rollDrop(rng, { spread: 0, life: 1 })).toBe('life');
  });

  it('falls back to spread when no kind has a weight', () => {
    expect(rollDrop(seeded(), { spread: 0, life: 0 })).toBe('spread');
  });
});

describe('spread', () => {
  it('climbs one level per capsule from 0 to 4', () => {
    let level = 0;
    const seen = [];
    for (let i = 0; i < 4; i++) {
      const out = collectSpread(level);
      expect(out.bonus).toBe(0);
      level = out.level;
      seen.push(level);
    }
    expect(seen).toEqual([1, 2, 3, 4]);
  });

  it('gives MAX POWER +1,000 at level 4 and stays there', () => {
    expect(collectSpread(4)).toEqual({ level: 4, bonus: 1000 });
  });

  it('resets to level 0 when a ship is lost', () => {
    expect(SPREAD_AFTER_DEATH).toBe(0);
  });

  it('uses the top level and bonus it is given', () => {
    expect(collectSpread(1, 2, 50)).toEqual({ level: 2, bonus: 0 });
    expect(collectSpread(2, 2, 50)).toEqual({ level: 2, bonus: 50 });
  });
});
