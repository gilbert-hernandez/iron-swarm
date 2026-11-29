// Dev-only debug helpers. Pure functions, so they can be unit-tested without Phaser.

/**
 * The wave to start at from a `?wave=N` query string, or null to start normally.
 * Accepts whole numbers of 2 or more; anything else (missing, empty, letters,
 * fractions, 0 or 1) gives null. There's no upper bound here: WaveManager.skipTo
 * clamps values past the last wave to the Hive Queen.
 * @param {string} search  location.search, e.g. "?wave=6"
 * @param {boolean} enabled  DEBUG.enabled; false always gives null
 * @returns {number | null}
 */
export function startWaveFrom(search, enabled) {
  if (!enabled) return null;
  const raw = new URLSearchParams(search).get('wave');
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 2 ? n : null;
}
