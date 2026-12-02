import { describe, expect, it } from 'vitest';
import { BOSS } from '../src/config.js';
import { bossMaxHp, defeatBonus, entersPhase2 } from '../src/rules/boss.js';

describe('boss config matches the boss spec', () => {
  it('has 60 HP, +25 % per loop and a 5,000 × loop defeat bonus', () => {
    expect(BOSS.hp).toBe(60);
    expect(BOSS.hpLoopMul).toBe(0.25);
    expect(BOSS.defeatBonus).toBe(5000);
  });
});

describe('bossMaxHp', () => {
  it('is 60, 75 and 90 in loops 1 to 3', () => {
    expect([1, 2, 3].map((l) => bossMaxHp(l))).toEqual([60, 75, 90]);
  });

  it('rounds to the nearest whole number', () => {
    expect(bossMaxHp(2, 61)).toBe(76); // 76.25
    expect(bossMaxHp(3, 61)).toBe(92); // 91.5
  });
});

describe('entersPhase2', () => {
  it('breaks the hull on the 30th of 60 hits, not before', () => {
    expect(entersPhase2(31, 60, 1)).toBe(false);
    expect(entersPhase2(30, 60, 1)).toBe(true);
  });

  it('happens only once', () => {
    expect(entersPhase2(29, 60, 2)).toBe(false);
  });

  it('rounds the half down for odd HP (75 → at 37)', () => {
    expect(entersPhase2(38, 75, 1)).toBe(false);
    expect(entersPhase2(37, 75, 1)).toBe(true);
  });

  it('not on the killing hit', () => {
    expect(entersPhase2(0, 60, 1)).toBe(false);
  });
});

describe('defeatBonus', () => {
  it('is 5,000 × the loop', () => {
    expect([1, 2, 3].map((l) => defeatBonus(l))).toEqual([5000, 10000, 15000]);
  });
});
