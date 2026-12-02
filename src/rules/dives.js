import { DIVES } from '../config.js';
import { floatBetween, pickWeighted } from '../util/rng.js';

// Dive rules (IS-45; the `dives` spec): per-loop rate and diver limit, who dives, the gap between dives. Phaser-free.
// Dive speed per loop is loopSpeedMul in rules/waves.js.

/** @typedef {import('../util/rng.js').Rng} Rng */

/**
 * Dives per second in loop n: the wave's rate ×rateLoopMul per loop after the first.
 * @param {number} base  the wave's diveRate from waves.json
 * @param {number} loop  1-based
 * @param {number} [perLoop=DIVES.rateLoopMul]
 */
export function diveRate(base, loop, perLoop = DIVES.rateLoopMul) {
  return base * Math.pow(perLoop, loop - 1);
}

/**
 * Most enemies diving at once in loop n: the wave's maxDivers + 1 per loop after the first, capped.
 * @param {number} base  the wave's maxDivers from waves.json
 * @param {number} loop  1-based
 * @param {number} [cap=DIVES.maxDiversCap]
 */
export function maxDivers(base, loop, cap = DIVES.maxDiversCap) {
  return Math.min(cap, base + loop - 1);
}

/**
 * Picks a docked enemy to dive, weighted by its type's weight (ENEMIES[type].weight).
 * @template {{ def: { weight: number } }} E
 * @param {readonly E[]} docked
 * @param {Rng} rng
 * @returns {E | undefined}  undefined when nothing is docked
 */
export function pickDiver(docked, rng) {
  if (!docked.length) return undefined;
  return pickWeighted(rng, docked, (e) => e.def.weight) ?? docked[0];
}

/**
 * Milliseconds until the next dive attempt: 1 / rate, varied by 0.6–1.4× so dives don't feel metronomic.
 * @param {number} rate  dives per second (> 0)
 * @param {Rng} rng
 */
export function nextDiveGap(rate, rng) {
  return (1000 / rate) * floatBetween(rng, 0.6, 1.4);
}
