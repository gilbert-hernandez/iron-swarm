import { ARCADE_SCORES, HIGH_SCORE_KEY } from '../config.js';
import { loadBest, recordScore, scoresKey } from '../util/arcadeScores.js';

// High-score rules (IS-45, IS-46; the `game-flow`, `saved-data` and `arcade-scores` specs). Phaser-free.
// Iron Swarm's side of Arcade Scores v1: ../util/arcadeScores.js is a verbatim copy of Arcade's client
// (never edit it); everything game-specific (slug, mode, entry shape, debug runs, migration) is here.

/** @typedef {import('../util/arcadeScores.js').Best} Best */

/**
 * Test seams. `storage` replaces localStorage (null = unavailable), `target` replaces window.parent
 * (null = not framed), `now` gives the time, `gameVersion` defaults to the build's version, and `warn`
 * replaces the dev console warning.
 * @typedef {object} ScoreOptions
 * @property {Pick<Storage, 'getItem' | 'setItem'> | null} [storage]
 * @property {{ postMessage: Function } | null} [target]
 * @property {() => Date} [now]
 * @property {string} [gameVersion]
 * @property {(msg: string, err: unknown) => void} [warn]
 */

/**
 * A finished run, as Game knows it.
 * @typedef {object} Run
 * @property {number} score
 * @property {number} timeMs  play time, pauses excluded
 * @property {number} stage
 * @property {number} loop
 * @property {number} kills
 * @property {boolean} [debugUsed]  dev builds: ?wave=N or the kill key was used
 */

/** The client's options, passing on only the seams that were given (absent = the client's default). */
function clientOptions(options) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const k of ['storage', 'target', 'now']) if (k in options) out[k] = options[k];
  return out;
}

function defaultWarn(msg, err) {
  if (import.meta.env?.DEV) console.warn(msg, err);
}

/** localStorage, or null where even touching it throws (sandboxed frames). */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The high score after reaching `score`. Only a strictly higher score is a new high.
 * Drives the live HUD; saving happens once, at the end of the run (recordRun).
 * @param {number} score
 * @param {number} high
 * @returns {{ high: number, isNew: boolean }}
 */
export function updateHighScore(score, high) {
  return score > high ? { high: score, isNew: true } : { high, isNew: false };
}

/**
 * The saved high score, or 0 if there is none or storage is blocked.
 * @param {ScoreOptions} [options]
 * @returns {number}
 */
export function loadHighScore(options = {}) {
  const { game, mode } = ARCADE_SCORES;
  return loadBest(game, mode, clientOptions(options))?.score ?? 0;
}

/**
 * Records a finished run: saves it as the best if higher, queues it for the Arcade page and posts it
 * to the parent window when framed. Returns null, recording nothing, for a debug run. Never throws:
 * an invalid entry (a bug) is warned about in dev builds and skipped.
 * @param {Run} run
 * @param {ScoreOptions} [options]
 * @returns {{ best: Best | null, isNew: boolean } | null}
 */
export function recordRun(run, options = {}) {
  if (run.debugUsed) return null;
  const { game, mode } = ARCADE_SCORES;
  try {
    return recordScore(
      {
        game,
        mode,
        score: run.score,
        gameVersion: options.gameVersion ?? __APP_VERSION__,
        timeMs: Math.round(run.timeMs),
        stats: { stage: run.stage, loop: run.loop, kills: run.kills },
      },
      clientOptions(options),
    );
  } catch (err) {
    (options.warn ?? defaultWarn)('[high-score] run not recorded', err);
    return null;
  }
}

/** gameVersion written with a migrated best: the old key never recorded one. */
export const LEGACY_GAME_VERSION = 'pre-0.4.0';

/**
 * Copies a pre-0.4.0 high score (`ironswarm.highScore`) into the Arcade key as the best, once: only
 * when the Arcade key has no best for our mode and could be read. Adds no pending entry (there's no
 * run behind it) and leaves the old key alone. Never throws.
 * @param {ScoreOptions} [options]
 * @returns {boolean} true if it wrote
 */
export function migrateLegacyHighScore(options = {}) {
  const storage = 'storage' in options ? options.storage : defaultStorage();
  const now = options.now ?? (() => new Date());
  const { game, mode } = ARCADE_SCORES;
  if (!storage) return false;
  try {
    const raw = storage.getItem(HIGH_SCORE_KEY);
    const score = raw === null || raw.trim() === '' ? NaN : Number(raw);
    if (!Number.isSafeInteger(score) || score <= 0) return false;

    const key = scoresKey(game);
    const text = storage.getItem(key);
    /** @type {any} */
    let data = { best: {}, pending: [] };
    if (text) {
      data = JSON.parse(text); // unparseable: caught below, nothing written
      if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    }
    if (loadBest(game, mode, { storage: /** @type {Storage} */ (storage) })) return false;

    const best = data.best && typeof data.best === 'object' && !Array.isArray(data.best) ? data.best : {};
    data.best = { ...best, [mode]: { score, at: now().toISOString(), gameVersion: LEGACY_GAME_VERSION } };
    if (!Array.isArray(data.pending)) data.pending = [];
    storage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
