import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadNumber, loadString, saveString } from '../src/util/storage.js';

/** A minimal in-memory localStorage. */
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

const blocked = () => {
  throw new Error('SecurityError: storage is blocked');
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('storage with working localStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('round-trips a string', () => {
    expect(saveString('ironswarm.muted', '1')).toBe(true);
    expect(loadString('ironswarm.muted')).toBe('1');
  });

  it('returns null for a missing key', () => {
    expect(loadString('nope')).toBeNull();
  });

  it('reads a saved number', () => {
    saveString('ironswarm.highScore', '12340');
    expect(loadNumber('ironswarm.highScore')).toBe(12340);
  });

  it.each(['', '  ', 'abc', 'NaN', 'Infinity'])('falls back for a corrupt number %j', (raw) => {
    saveString('n', raw);
    expect(loadNumber('n')).toBe(0);
    expect(loadNumber('n', 7)).toBe(7);
  });

  it('falls back for a missing number', () => {
    expect(loadNumber('missing', 5)).toBe(5);
  });
});

describe('storage when the browser blocks it', () => {
  it('never throws when getItem and setItem throw', () => {
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(loadString('k')).toBeNull();
    expect(saveString('k', 'v')).toBe(false);
    expect(loadNumber('k', 3)).toBe(3);
  });

  it('never throws when reading localStorage itself throws', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: blocked });
    try {
      expect(loadString('k')).toBeNull();
      expect(saveString('k', 'v')).toBe(false);
      expect(loadNumber('k')).toBe(0);
    } finally {
      delete globalThis.localStorage;
    }
  });

  it('treats a missing localStorage as blocked', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(loadString('k')).toBeNull();
    expect(saveString('k', 'v')).toBe(false);
  });
});
