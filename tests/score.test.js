import { afterEach, describe, expect, it, vi } from 'vitest';
import { HIGH_SCORE_KEY } from '../src/config.js';
import { loadHighScore, saveHighScore, updateHighScore } from '../src/rules/score.js';

/** A minimal in-memory localStorage. */
function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('updateHighScore', () => {
  it('takes a higher score as the new high', () => {
    expect(updateHighScore(1200, 1000)).toEqual({ high: 1200, isNew: true });
  });

  it('keeps the high on a tie or a lower score', () => {
    expect(updateHighScore(1000, 1000)).toEqual({ high: 1000, isNew: false });
    expect(updateHighScore(500, 1000)).toEqual({ high: 1000, isNew: false });
  });

  it('makes any first score above 0 a new high', () => {
    expect(updateHighScore(50, 0)).toEqual({ high: 50, isNew: true });
  });
});

describe('high-score storage', () => {
  it('saves under ironswarm.highScore and loads it back', () => {
    const store = memoryStorage();
    vi.stubGlobal('localStorage', store);
    expect(HIGH_SCORE_KEY).toBe('ironswarm.highScore');
    expect(saveHighScore(12340)).toBe(true);
    expect(store.data.get('ironswarm.highScore')).toBe('12340');
    expect(loadHighScore()).toBe(12340);
  });

  it('loads 0 when nothing is saved or the value is corrupt', () => {
    const store = memoryStorage();
    vi.stubGlobal('localStorage', store);
    expect(loadHighScore()).toBe(0);
    store.setItem(HIGH_SCORE_KEY, 'abc');
    expect(loadHighScore()).toBe(0);
  });

  it('loads 0 and fails the save quietly when storage is blocked', () => {
    const blocked = () => {
      throw new Error('SecurityError: storage is blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(loadHighScore()).toBe(0);
    expect(saveHighScore(500)).toBe(false);
  });
});
