import { HIGH_SCORE_KEY } from '../config.js';
import { loadNumber, saveString } from '../util/storage.js';

// High-score rules and storage (IS-45; the `game-flow` and `saved-data` specs). Phaser-free.

/**
 * The high score after reaching `score`. Only a strictly higher score is a new high.
 * @param {number} score
 * @param {number} high
 * @returns {{ high: number, isNew: boolean }}
 */
export function updateHighScore(score, high) {
  return score > high ? { high: score, isNew: true } : { high, isNew: false };
}

/** The saved high score, or 0 if there is none or storage is blocked. */
export function loadHighScore() {
  return loadNumber(HIGH_SCORE_KEY, 0);
}

/**
 * Saves the high score. Returns false if storage is blocked or full (the game carries on).
 * @param {number} high
 */
export function saveHighScore(high) {
  return saveString(HIGH_SCORE_KEY, String(high));
}
