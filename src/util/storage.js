// localStorage that never throws. Sandboxed iframes and some private modes block storage,
// and even reading `window.localStorage` can throw a SecurityError there. Every access is
// wrapped on its own and failures are silent (no logging), so the game keeps running with
// defaults and simply doesn't remember anything between visits.

/**
 * @param {string} key
 * @returns {string | null}  the saved string, or null if missing or storage is blocked
 */
export function loadString(key) {
  try {
    return globalThis.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * @param {string} key
 * @param {string} value
 * @returns {boolean}  false if storage is blocked or full
 */
export function saveString(key, value) {
  try {
    globalThis.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} key
 * @param {number} [fallback=0]
 * @returns {number}  the saved number, or `fallback` if missing, not a finite number, or blocked
 */
export function loadNumber(key, fallback = 0) {
  const raw = loadString(key);
  if (raw === null || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}
