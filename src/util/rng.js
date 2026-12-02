// The game's only source of randomness (IS-45). Systems take an `rng` and draw through these
// helpers instead of calling Math.random or Phaser's random functions (ESLint enforces it), so
// tests can inject a seeded source and get the same choices every run.

/** @typedef {() => number} Rng  returns a number in [0, 1) */

/**
 * A small seeded PRNG (mulberry32), the same generator Gun Hands and Saddle Shot use in tests.
 * @param {number} [seed=1]
 * @returns {Rng}
 */
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The unseeded source the game uses by default. @type {Rng} */
export const defaultRng = Math.random;

/**
 * A whole number from min to max, both included (like Phaser.Math.Between).
 * @param {Rng} rng @param {number} min @param {number} max
 */
export function between(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * A float from min (included) to max (excluded).
 * @param {Rng} rng @param {number} min @param {number} max
 */
export function floatBetween(rng, min, max) {
  return min + rng() * (max - min);
}

/**
 * True with probability p.
 * @param {Rng} rng @param {number} p
 */
export function chance(rng, p) {
  return rng() < p;
}

/**
 * Picks one item with probability weight / total. Items with weight 0 are never picked.
 * Returns undefined when there is nothing with a positive weight.
 * @template T
 * @param {Rng} rng
 * @param {readonly T[]} items
 * @param {(item: T) => number} weightOf
 * @returns {T | undefined}
 */
export function pickWeighted(rng, items, weightOf) {
  let last;
  let total = 0;
  for (const it of items) {
    const w = weightOf(it);
    if (w > 0) {
      total += w;
      last = it;
    }
  }
  if (total <= 0) return undefined;

  let r = rng() * total;
  for (const it of items) {
    const w = weightOf(it);
    if (w <= 0) continue;
    r -= w;
    if (r < 0) return it;
  }
  return last; // float rounding left r at exactly 0
}

/**
 * A shuffled copy (Fisher–Yates). The input is not changed.
 * @template T
 * @param {Rng} rng
 * @param {readonly T[]} array
 * @returns {T[]}
 */
export function shuffle(rng, array) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = between(rng, 0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
