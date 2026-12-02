import { describe, expect, it, vi } from 'vitest';
import { ARCADE_SCORES, HIGH_SCORE_KEY } from '../src/config.js';
import {
  LEGACY_GAME_VERSION,
  loadHighScore,
  migrateLegacyHighScore,
  recordRun,
  updateHighScore,
} from '../src/rules/score.js';

const KEY = 'arcade.scores.v1.iron-swarm';
const NOW = () => new Date('2026-12-02T18:00:00.000Z');

/** A minimal in-memory localStorage. */
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

/** Storage where every access throws, as in a sandboxed iframe. */
function blockedStorage() {
  const blocked = () => {
    throw new Error('SecurityError: storage is blocked');
  };
  return { getItem: blocked, setItem: blocked };
}

/** A stub parent window collecting posted messages. */
function stubTarget() {
  const messages = [];
  return { messages, postMessage: (msg, origin) => messages.push({ msg, origin }) };
}

const read = (store) => JSON.parse(store.data.get(KEY));
const run = (over = {}) => ({ score: 12340, timeMs: 95000.4, stage: 4, loop: 1, kills: 61, ...over });
// target: null = not framed, so tests never touch a real window.
const opts = (store, over = {}) => ({ storage: store, target: null, now: NOW, gameVersion: '0.4.0', ...over });

describe('ARCADE_SCORES', () => {
  it('uses the catalog slug and the contract mode pattern', () => {
    expect(ARCADE_SCORES).toEqual({ game: 'iron-swarm', mode: 'default' });
    const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    expect(ARCADE_SCORES.game).toMatch(slug);
    expect(ARCADE_SCORES.mode).toMatch(slug);
  });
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

describe('loadHighScore', () => {
  it('is 0 with no saved key', () => {
    expect(loadHighScore({ storage: memoryStorage() })).toBe(0);
  });

  it('reads the default mode best', () => {
    const store = memoryStorage({
      [KEY]: JSON.stringify({ best: { default: { score: 777, at: 'x', gameVersion: '0.4.0' } }, pending: [] }),
    });
    expect(loadHighScore({ storage: store })).toBe(777);
  });

  it('is 0 for a corrupt key or blocked storage', () => {
    expect(loadHighScore({ storage: memoryStorage({ [KEY]: 'abc' }) })).toBe(0);
    expect(loadHighScore({ storage: blockedStorage() })).toBe(0);
    expect(loadHighScore({ storage: null })).toBe(0);
  });
});

describe('recordRun', () => {
  it('saves a first run as the best and queues the entry', () => {
    const store = memoryStorage();
    const result = recordRun(run(), opts(store));
    expect(result).toEqual({
      isNew: true,
      best: { score: 12340, at: '2026-12-02T18:00:00.000Z', gameVersion: '0.4.0' },
    });
    const data = read(store);
    expect(data.best.default.score).toBe(12340);
    expect(data.pending).toHaveLength(1);
    expect(data.pending[0]).toMatchObject({
      v: 1,
      game: 'iron-swarm',
      mode: 'default',
      score: 12340,
      gameVersion: '0.4.0',
      timeMs: 95000,
      stats: { stage: 4, loop: 1, kills: 61 },
    });
    expect(loadHighScore({ storage: store })).toBe(12340);
  });

  it('queues a tie or lower run without making it the best', () => {
    const store = memoryStorage();
    recordRun(run(), opts(store));
    expect(recordRun(run(), opts(store))).toMatchObject({ isNew: false, best: { score: 12340 } });
    expect(recordRun(run({ score: 50 }), opts(store))).toMatchObject({ isNew: false });
    expect(read(store).pending.map((e) => e.score)).toEqual([12340, 12340, 50]);
    expect(read(store).best.default.score).toBe(12340);
  });

  it('records a run of 0 points', () => {
    const store = memoryStorage();
    expect(recordRun(run({ score: 0 }), opts(store))).toMatchObject({ isNew: true });
    expect(read(store).pending).toHaveLength(1);
  });

  it('records nothing for a debug run', () => {
    const store = memoryStorage();
    const target = stubTarget();
    expect(recordRun(run({ debugUsed: true }), opts(store, { target }))).toBeNull();
    expect(store.data.has(KEY)).toBe(false);
    expect(target.messages).toHaveLength(0);
  });

  it('posts the entry to a framing parent with the pending id', () => {
    vi.stubGlobal('location', { origin: 'https://arcade.example' });
    try {
      const store = memoryStorage();
      const target = stubTarget();
      recordRun(run(), opts(store, { target }));
      expect(target.messages).toHaveLength(1);
      const { msg, origin } = target.messages[0];
      expect(origin).toBe('https://arcade.example');
      expect(msg).toMatchObject({ type: 'arcade:score', game: 'iron-swarm', mode: 'default', score: 12340 });
      expect(msg.id).toBe(read(store).pending[0].id);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('posts nothing when not framed', () => {
    const store = memoryStorage();
    // target null is the "not framed" seam; nothing to collect, and nothing throws.
    expect(recordRun(run(), opts(store, { target: null }))).toMatchObject({ isNew: true });
  });

  it('never throws on blocked storage, and reports no new best', () => {
    expect(recordRun(run(), opts(blockedStorage()))).toEqual({ best: null, isNew: false });
    expect(recordRun(run(), opts(null))).toEqual({ best: null, isNew: false });
  });

  it('skips an invalid run with a warning instead of throwing', () => {
    const store = memoryStorage();
    const warn = vi.fn();
    expect(recordRun(run({ score: 1.5 }), opts(store, { warn }))).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(store.data.has(KEY)).toBe(false);
  });
});

describe('migrateLegacyHighScore', () => {
  it('copies the old high score in as the best, with nothing pending', () => {
    const store = memoryStorage({ [HIGH_SCORE_KEY]: '25000' });
    expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(true);
    expect(read(store)).toEqual({
      best: { default: { score: 25000, at: '2026-12-02T18:00:00.000Z', gameVersion: LEGACY_GAME_VERSION } },
      pending: [],
    });
    expect(store.data.get(HIGH_SCORE_KEY)).toBe('25000');
    expect(loadHighScore({ storage: store })).toBe(25000);
  });

  it('never overwrites an existing best, even a lower one', () => {
    for (const existing of [30000, 100]) {
      const arcade = JSON.stringify({
        best: { default: { score: existing, at: 'x', gameVersion: '0.4.0' } },
        pending: [],
      });
      const store = memoryStorage({ [HIGH_SCORE_KEY]: '25000', [KEY]: arcade });
      expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(false);
      expect(store.data.get(KEY)).toBe(arcade);
    }
  });

  it('does nothing when there is no usable old score', () => {
    for (const old of [undefined, '0', '', 'abc', '-5', '12.5']) {
      const store = memoryStorage(old === undefined ? {} : { [HIGH_SCORE_KEY]: old });
      expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(false);
      expect(store.data.has(KEY)).toBe(false);
    }
  });

  it('never writes an Arcade key it could not parse', () => {
    const store = memoryStorage({ [HIGH_SCORE_KEY]: '25000', [KEY]: 'abc' });
    expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(false);
    expect(store.data.get(KEY)).toBe('abc');
  });

  it('keeps pending runs already in the key', () => {
    const store = memoryStorage({ [HIGH_SCORE_KEY]: '25000' });
    // A run recorded in pending with no best (e.g. the best was lost): the migration only adds the best.
    recordRun(run({ score: 10 }), opts(store));
    const data = read(store);
    delete data.best.default;
    store.setItem(KEY, JSON.stringify(data));
    expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(true);
    expect(read(store).pending).toHaveLength(1);
    expect(read(store).best.default.score).toBe(25000);
  });

  it('runs once: a second call writes nothing', () => {
    const store = memoryStorage({ [HIGH_SCORE_KEY]: '25000' });
    expect(migrateLegacyHighScore({ storage: store, now: NOW })).toBe(true);
    const after = store.data.get(KEY);
    expect(migrateLegacyHighScore({ storage: store, now: () => new Date() })).toBe(false);
    expect(store.data.get(KEY)).toBe(after);
  });

  it('never throws on blocked or missing storage', () => {
    expect(migrateLegacyHighScore({ storage: blockedStorage() })).toBe(false);
    expect(migrateLegacyHighScore({ storage: null })).toBe(false);
  });
});
