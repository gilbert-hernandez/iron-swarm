import { describe, expect, it } from 'vitest';
import { startWaveFrom } from '../src/util/debug.js';

describe('startWaveFrom', () => {
  it('ignores the URL when debug is off (production builds)', () => {
    expect(startWaveFrom('?wave=6', false)).toBeNull();
  });

  it('returns whole wave numbers of 2 or more', () => {
    expect(startWaveFrom('?wave=3', true)).toBe(3);
    expect(startWaveFrom('?wave=6', true)).toBe(6);
    expect(startWaveFrom('?foo=1&wave=4', true)).toBe(4);
  });

  it('leaves values past the boss for WaveManager.skipTo to clamp', () => {
    expect(startWaveFrom('?wave=99', true)).toBe(99);
  });

  it.each(['', '?wave=', '?wave=%20', '?wave=abc', '?wave=0', '?wave=1', '?wave=2.5', '?wave=-3', '?other=6'])(
    'gives null for %j',
    (search) => {
      expect(startWaveFrom(search, true)).toBeNull();
    },
  );
});
