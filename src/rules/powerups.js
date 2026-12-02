import { POWERUPS } from '../config.js';
import { between, chance, pickWeighted } from '../util/rng.js';

// Power-up rules (IS-45; the `powerups` spec): carriers, the drop table, spread levels and MAX POWER. Phaser-free.

/** @typedef {import('../util/rng.js').Rng} Rng */

/** Capsule kinds, in drop-table order. */
export const KINDS = /** @type {const} */ (['spread', 'life']);

/** Spread level after losing a ship. */
export const SPREAD_AFTER_DEATH = 0;

/**
 * Chance that a wave has a carrier in loop n. The last entry holds for every later loop.
 * @param {number} loop 1-based
 * @param {readonly number[]} [table=POWERUPS.carrierChance]
 */
export function carrierChance(loop, table = POWERUPS.carrierChance) {
  return table[Math.min(Math.max(loop, 1), table.length) - 1];
}

/**
 * Which spawn indices of a wave become carriers: one roll against `p`, then one index at
 * random, so a wave has 0 or 1 carrier. None when the wave has no enemies.
 * @param {number} total  enemies the wave will spawn
 * @param {number} p      carrier chance
 * @param {Rng} rng
 * @returns {Set<number>}
 */
export function pickCarriers(total, p, rng) {
  if (total <= 0 || !chance(rng, p)) return new Set();
  return new Set([between(rng, 0, total - 1)]);
}

/**
 * Rolls a carrier's (or the Queen's hull-break) drop from the weights.
 * @param {Rng} rng
 * @param {Record<string, number>} [weights=POWERUPS.drops]
 * @returns {string}
 */
export function rollDrop(rng, weights = POWERUPS.drops) {
  return pickWeighted(rng, KINDS, (k) => weights[k] ?? 0) ?? KINDS[0];
}

/**
 * Collecting a spread capsule: one level up, or the MAX POWER bonus at the top level.
 * @param {number} level  current spread level
 * @param {number} [maxLevel=POWERUPS.spread.length - 1]
 * @param {number} [maxBonus=POWERUPS.maxBonus]
 * @returns {{ level: number, bonus: number }}
 */
export function collectSpread(level, maxLevel = POWERUPS.spread.length - 1, maxBonus = POWERUPS.maxBonus) {
  return level >= maxLevel ? { level, bonus: maxBonus } : { level: level + 1, bonus: 0 };
}
