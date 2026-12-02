import { BOSS } from '../config.js';

// Hive Queen rules (IS-45; the `boss` spec): HP per loop, the phase-2 threshold, the defeat bonus. Phaser-free.

/**
 * The Queen's HP in loop n: base HP plus hpLoopMul of it per loop after the first, rounded.
 * @param {number} loop  1-based
 * @param {number} [base=BOSS.hp]
 * @param {number} [perLoop=BOSS.hpLoopMul]
 */
export function bossMaxHp(loop, base = BOSS.hp, perLoop = BOSS.hpLoopMul) {
  return Math.round(base * (1 + perLoop * (loop - 1)));
}

/**
 * Does this core hit break her hull? Once, in phase 1, when HP falls to half or less (and she's still alive).
 * @param {number} hp     HP after the hit
 * @param {number} maxHp
 * @param {number} phase  1 or 2
 */
export function entersPhase2(hp, maxHp, phase) {
  return phase === 1 && hp > 0 && hp <= maxHp / 2;
}

/**
 * Points for destroying the Queen in loop n.
 * @param {number} loop  1-based
 * @param {number} [bonus=BOSS.defeatBonus]
 */
export function defeatBonus(loop, bonus = BOSS.defeatBonus) {
  return bonus * loop;
}
