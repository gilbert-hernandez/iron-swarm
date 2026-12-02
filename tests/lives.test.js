import { describe, expect, it } from 'vitest';
import { PLAYER, POWERUPS } from '../src/config.js';
import { addShip, extraShipsEarned } from '../src/rules/lives.js';

describe('lives config matches the lives spec', () => {
  it('starts with 4, extra ships at 10k then every 10k, max 6, +2,000 for a 1UP at the cap', () => {
    expect(PLAYER.startLives).toBe(4);
    expect(PLAYER.extraLifeFirst).toBe(10000);
    expect(PLAYER.extraLifeEvery).toBe(10000);
    expect(PLAYER.maxLives).toBe(6);
    expect(POWERUPS.lifeCappedBonus).toBe(2000);
  });
});

describe('extraShipsEarned', () => {
  it('earns nothing below the threshold', () => {
    expect(extraShipsEarned(9950, 10000)).toEqual({ count: 0, next: 10000 });
  });

  it('earns the first ship at 10,000 and moves the next to 20,000', () => {
    expect(extraShipsEarned(10050, 10000)).toEqual({ count: 1, next: 20000 });
  });

  it('earns ships at 10k, 20k and 30k as the score climbs', () => {
    let next = PLAYER.extraLifeFirst;
    const earnedAt = [];
    for (let score = 0; score <= 35000; score += 50) {
      const e = extraShipsEarned(score, next);
      if (e.count) earnedAt.push(score);
      next = e.next;
    }
    expect(earnedAt).toEqual([10000, 20000, 30000]);
    expect(next).toBe(40000);
  });

  it('earns one ship per threshold on a big jump', () => {
    expect(extraShipsEarned(30500, 10000)).toEqual({ count: 3, next: 40000 });
  });

  it('uses the step it is given', () => {
    expect(extraShipsEarned(250, 100, 50)).toEqual({ count: 4, next: 300 });
  });
});

describe('addShip', () => {
  it('adds a ship below the cap', () => {
    expect(addShip(4)).toEqual({ lives: 5, bonus: 0 });
    expect(addShip(5, 2000)).toEqual({ lives: 6, bonus: 0 });
  });

  it('gives nothing for a threshold at 6 ships', () => {
    expect(addShip(6)).toEqual({ lives: 6, bonus: 0 });
  });

  it('gives +2,000 for a 1UP at 6 ships', () => {
    expect(addShip(6, POWERUPS.lifeCappedBonus)).toEqual({ lives: 6, bonus: 2000 });
  });

  it('keeps 6 ships and moves the next threshold to 50,000 when passing 40,000 at the cap', () => {
    const e = extraShipsEarned(40050, 40000);
    expect(e).toEqual({ count: 1, next: 50000 });
    expect(addShip(6).lives).toBe(6);
  });

  it('uses the cap it is given', () => {
    expect(addShip(2, 0, 3)).toEqual({ lives: 3, bonus: 0 });
    expect(addShip(3, 9, 3)).toEqual({ lives: 3, bonus: 9 });
  });
});
