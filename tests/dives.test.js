import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIVES, ENEMIES } from '../src/config.js';
import { diveRate, maxDivers, nextDiveGap, pickDiver } from '../src/rules/dives.js';
import { seeded } from '../src/util/rng.js';

const waves = JSON.parse(readFileSync(new URL('../public/assets/data/waves.json', import.meta.url), 'utf8')).waves;

/** A docked enemy as pickDiver sees it. */
const enemy = (type) => ({ type, def: ENEMIES[type] });

describe('dive config matches the dives spec', () => {
  it('has the per-wave rates and limits 0.15/1, 0.25/2, 0.35/2, 0.45/3, 0.55/3', () => {
    expect(waves.map((w) => [w.diveRate, w.maxDivers])).toEqual([
      [0.15, 1],
      [0.25, 2],
      [0.35, 2],
      [0.45, 3],
      [0.55, 3],
    ]);
  });

  it('weights wasps 2.5, drones 1 and beetles 0.7, and starts dives 1.2 s after docking', () => {
    expect([ENEMIES.wasp.weight, ENEMIES.drone.weight, ENEMIES.beetle.weight]).toEqual([2.5, 1, 0.7]);
    expect(DIVES.startDelay).toBe(1200);
  });
});

describe('diveRate', () => {
  it('is the wave rate in loop 1 and ×1.25 each loop after', () => {
    expect(diveRate(0.15, 1)).toBe(0.15);
    expect(diveRate(0.15, 2)).toBeCloseTo(0.1875);
    expect(diveRate(0.15, 3)).toBeCloseTo(0.234375);
  });

  it('is 0 for a wave with no rate', () => {
    expect(diveRate(0, 4)).toBe(0);
  });
});

describe('maxDivers', () => {
  it('goes up by one per loop', () => {
    expect([1, 2, 3].map((l) => maxDivers(1, l))).toEqual([1, 2, 3]);
  });

  it('never goes above 5', () => {
    expect(maxDivers(3, 3)).toBe(5);
    expect(maxDivers(3, 10)).toBe(5);
  });

  it('uses the cap it is given', () => {
    expect(maxDivers(2, 5, 4)).toBe(4);
  });
});

describe('pickDiver', () => {
  it('picks nothing when nothing is docked', () => {
    expect(pickDiver([], seeded())).toBeUndefined();
  });

  it('picks wasps about 2.5 times as often as drones', () => {
    const docked = [enemy('wasp'), enemy('wasp'), enemy('drone'), enemy('drone')];
    const rng = seeded(31);
    const counts = { wasp: 0, drone: 0 };
    for (let i = 0; i < 20000; i++) counts[pickDiver(docked, rng).type]++;
    expect(counts.wasp / counts.drone).toBeGreaterThan(2.3);
    expect(counts.wasp / counts.drone).toBeLessThan(2.7);
  });

  it('only ever picks from the docked list', () => {
    const docked = [enemy('beetle')];
    expect(pickDiver(docked, seeded(32))).toBe(docked[0]);
  });

  it('is repeatable with a seed', () => {
    const docked = ['drone', 'wasp', 'beetle', 'drone', 'wasp'].map(enemy);
    const run = () => {
      const rng = seeded(33);
      return Array.from({ length: 30 }, () => docked.indexOf(pickDiver(docked, rng)));
    };
    expect(run()).toEqual(run());
  });
});

describe('nextDiveGap', () => {
  it('stays between 0.6× and 1.4× of 1 / rate', () => {
    const rng = seeded(34);
    for (let i = 0; i < 2000; i++) {
      const gap = nextDiveGap(0.25, rng);
      expect(gap).toBeGreaterThanOrEqual(2400);
      expect(gap).toBeLessThan(5600);
    }
  });

  it('averages about 1 / rate', () => {
    const rng = seeded(35);
    let sum = 0;
    for (let i = 0; i < 10000; i++) sum += nextDiveGap(0.5, rng);
    expect(sum / 10000).toBeCloseTo(2000, -1);
  });
});
