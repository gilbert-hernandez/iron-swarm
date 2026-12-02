import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WAVES } from '../src/config.js';
import { loopSpeedMul, resolvePaths, slotsByType, validateWaves } from '../src/rules/waves.js';

/** @type {import('../src/rules/waves.js').WaveData} */
const shipped = JSON.parse(readFileSync(new URL('../public/assets/data/waves.json', import.meta.url), 'utf8'));

/** A small valid data set to break one thing at a time. */
const base = () => ({
  paths: {
    left: [
      [0, 0],
      [100, 200],
    ],
    right: { mirror: 'left' },
  },
  waves: [{ id: 1, groups: [{ type: 'drone', count: 4, paths: ['left', 'right'] }] }],
});

describe('the shipped waves.json', () => {
  it('has no problems', () => {
    expect(validateWaves(shipped)).toEqual([]);
  });

  it('has five waves', () => {
    expect(shipped.waves).toHaveLength(5);
  });

  it('resolves every path, mirrors included', () => {
    expect(Object.keys(resolvePaths(shipped.paths)).sort()).toEqual(Object.keys(shipped.paths).sort());
  });
});

describe('slotsByType', () => {
  it('counts the 10×5 formation: 4 beetles, 16 wasps, 20 drones', () => {
    expect(slotsByType()).toEqual({ beetle: 4, wasp: 16, drone: 20 });
  });
});

describe('loopSpeedMul', () => {
  it('is 1 in loop 1 and ×1.15 each loop after', () => {
    expect(WAVES.loopSpeedMul).toBe(1.15);
    expect(loopSpeedMul(1)).toBe(1);
    expect(loopSpeedMul(2)).toBeCloseTo(1.15);
    expect(loopSpeedMul(3)).toBeCloseTo(1.3225);
  });
});

describe('resolvePaths', () => {
  it('flips a mirror around the screen width', () => {
    const out = resolvePaths(base().paths, 720);
    expect(out.left).toEqual([
      [0, 0],
      [100, 200],
    ]);
    expect(out.right).toEqual([
      [720, 0],
      [620, 200],
    ]);
  });

  it('leaves out a mirror that cannot be resolved', () => {
    const out = resolvePaths({ a: [[1, 1]], b: { mirror: 'nope' }, c: { mirror: 'b' } });
    expect(Object.keys(out)).toEqual(['a']);
  });
});

describe('validateWaves catches', () => {
  it('a missing path', () => {
    const d = base();
    d.waves[0].groups[0].paths = ['left', 'ghost'];
    expect(validateWaves(d)).toEqual(['wave 1: path "ghost" doesn\'t exist']);
  });

  it('a mirror of a missing path', () => {
    const d = base();
    d.paths.right = { mirror: 'nope' };
    expect(validateWaves(d)).toEqual(['path "right" mirrors "nope", which doesn\'t exist']);
  });

  it('a mirror of a mirror', () => {
    const d = /** @type {any} */ (base());
    d.paths.again = { mirror: 'right' };
    expect(validateWaves(d)).toEqual(['path "again" mirrors "right", which is itself a mirror']);
  });

  it('an unknown enemy type', () => {
    const d = base();
    d.waves[0].groups[0].type = 'hornet';
    expect(validateWaves(d)).toEqual(['wave 1: unknown enemy type "hornet"']);
  });

  it('a count of 0', () => {
    const d = base();
    d.waves[0].groups[0].count = 0;
    expect(validateWaves(d)).toEqual(['wave 1: a drone group has count 0']);
  });

  it('a group with no paths', () => {
    const d = base();
    d.waves[0].groups[0].paths = [];
    expect(validateWaves(d)).toEqual(['wave 1: a drone group has no paths']);
  });

  it('more enemies of a type than slots, across groups', () => {
    const d = base();
    d.waves[0].groups = [
      { type: 'beetle', count: 3, paths: ['left'] },
      { type: 'beetle', count: 2, paths: ['right'] },
    ];
    expect(validateWaves(d)).toEqual(['wave 1: wants 5 beetles but the formation has 4 beetle slots']);
  });

  it('no waves at all', () => {
    expect(validateWaves({ paths: {}, waves: [] })).toEqual(['there are no waves']);
  });
});
