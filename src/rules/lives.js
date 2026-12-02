import { PLAYER } from '../config.js';

// Extra-ship rules (IS-45; the `lives` spec). Phaser-free.

/**
 * Extra ships earned by reaching `score`, given the next threshold. One ship per threshold
 * crossed, so a big jump can earn several. The cap is applied by addShip, not here: a
 * threshold crossed at the cap still moves `next` up.
 * @param {number} score
 * @param {number} next  the next threshold (starts at PLAYER.extraLifeFirst)
 * @param {number} [every=PLAYER.extraLifeEvery]
 * @returns {{ count: number, next: number }}
 */
export function extraShipsEarned(score, next, every = PLAYER.extraLifeEvery) {
  let count = 0;
  while (score >= next) {
    next += every;
    count++;
  }
  return { count, next };
}

/**
 * One more ship, up to the cap. At the cap the ship becomes `cappedBonus` points instead
 * (a 1UP capsule passes POWERUPS.lifeCappedBonus; score thresholds pass 0).
 * @param {number} lives
 * @param {number} [cappedBonus=0]
 * @param {number} [maxLives=PLAYER.maxLives]
 * @returns {{ lives: number, bonus: number }}
 */
export function addShip(lives, cappedBonus = 0, maxLives = PLAYER.maxLives) {
  return lives < maxLives ? { lives: lives + 1, bonus: 0 } : { lives, bonus: cappedBonus };
}
