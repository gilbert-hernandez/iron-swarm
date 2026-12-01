import { describe, expect, it } from 'vitest';
import { pauseLabel, stickStep } from '../src/util/menuInput.js';

describe('pauseLabel', () => {
  it('names the resume input for each device', () => {
    expect(pauseLabel('keyboard')).toBe('PRESS ESC TO RESUME');
    expect(pauseLabel('gamepad')).toBe('PRESS START TO RESUME');
    expect(pauseLabel('touch')).toBe('TAP RESUME');
  });

  it('falls back to the keyboard prompt', () => {
    expect(pauseLabel(undefined)).toBe('PRESS ESC TO RESUME');
  });
});

describe('stickStep', () => {
  const dz = 0.25;

  it('steps once when the stick leaves the centre', () => {
    expect(stickStep(0, 0.9, dz)).toEqual({ dir: 1, step: 1 });
    expect(stickStep(0, -0.9, dz)).toEqual({ dir: -1, step: -1 });
  });

  it('does not repeat while the stick is held', () => {
    expect(stickStep(1, 0.9, dz)).toEqual({ dir: 1, step: 0 });
    expect(stickStep(-1, -0.5, dz)).toEqual({ dir: -1, step: 0 });
  });

  it('ignores drift inside the deadzone and resets on return to centre', () => {
    expect(stickStep(0, 0.2, dz)).toEqual({ dir: 0, step: 0 });
    expect(stickStep(1, 0.1, dz)).toEqual({ dir: 0, step: 0 });
  });

  it('steps when the stick flips straight to the other side', () => {
    expect(stickStep(1, -0.8, dz)).toEqual({ dir: -1, step: -1 });
  });
});
