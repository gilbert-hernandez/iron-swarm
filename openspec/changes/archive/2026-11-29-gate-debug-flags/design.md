# Design: gate-debug-flags

## Context

- `src/config.js` has `DEBUG = { killKey: false, urlStartWave: true }`, edited by hand. `Game.create()` reads both: it binds `keydown-K` straight on `this.input.keyboard` (breaking the "all input through `Controls`" rule) and parses `?wave=N` inline with `Number(...)`, so `?wave=2.5` or `?wave=abc` reach `skipTo` or are silently dropped by luck.
- `WaveManager.skipTo(n)` already clamps `n` to `1 … waves.length + 1` (boss), and `Game.hitPlayer()` already returns early unless `player.canBeHit`.
- `localStorage` is touched in four places: `Title.makeHighScorePanel` (read high score), `Game.create` (read high score), `Game.addScore` (write high score), and `Audio.js` (`GameAudio` constructor reads mute, `toggleMute` writes it). Keys are `HIGH_SCORE_KEY` and `AUDIO.muteKey` in config. `Number(x || 0)` turns a corrupt value into `NaN`.
- `src/main.js` creates the game inside a `window` `load` handler and keeps no reference to it.
- Saddle Shot's pattern: `DEBUG.enabled = import.meta.env?.DEV ?? false` in config, debug keys checked against it, `if (import.meta.env.DEV) window.__GAME__ = game;` in `main.js`. Vite replaces `import.meta.env.DEV` with `false` in a build, so the guarded code is dead and tree-shaken.

## Goals / Non-Goals

**Goals:**
- One switch (`DEBUG.enabled`) that nobody has to remember to flip.
- Debug helpers that are pure and easy to unit-test once Vitest lands (IS-37/40).
- Keep storage keys and stored formats exactly as they are.

**Non-Goals:**
- A general settings/save system (versioned save objects, migrations). Two values don't need it.
- Gamepad or touch bindings for the kill key. It's a developer keyboard shortcut, so it's keyboard-only by design; this is the one documented exception to "new actions on all three devices".

## Decisions

### 1. Keep a `DEBUG` object, derived from the build

`DEBUG = { enabled: import.meta.env?.DEV ?? false, killKey: "K" }`, matching Saddle Shot. The two hand-edited booleans go away. The ticket says "remove the DEBUG constants"; this meets the intent (no flag to forget) while keeping the key name tunable in config like every other constant.
- *Alternative:* test `import.meta.env.DEV` inline everywhere. Rejected: scatters the check and differs from Saddle Shot.
- The optional chaining (`?.`) keeps `config.js` importable from Node (Vitest, the balance script) where `import.meta.env` is undefined.

### 2. `?wave=N` parsing in `src/util/debug.js`

`startWaveFrom(search, enabled)` returns an integer ≥ 2, or `null`:
- `null` when `enabled` is false, the parameter is missing, not a whole number (`Number.isInteger`), or below 2.
- Upper bound is left to `skipTo`, which already clamps to the boss, so the parser doesn't need to know the wave count.

`Game.create()` becomes `const start = startWaveFrom(location.search, DEBUG.enabled); if (start) this.waves.skipTo(start);`.

### 3. Kill key through `Controls`

`Controls` gets `onDebugKill(cb)`: when `DEBUG.enabled`, it binds `keydown-<DEBUG.killKey>` and removes it on scene `shutdown` (same pattern as `onConfirm`); otherwise it does nothing. Game calls `this.controls.onDebugKill(() => this.hitPlayer())`. `hitPlayer` already ignores the call while the ship is dead or invulnerable.
- *Alternative:* keep the listener in Game behind `DEBUG.enabled` (Saddle Shot puts its debug keys in its Course scene). Rejected: Iron Swarm's CLAUDE.md is strict that scenes never read keys, and IS-37 may add a lint rule for it.

### 4. `window.__GAME__` in `main.js`

Inside the `load` handler, after `new Phaser.Game(...)`: `if (import.meta.env.DEV) window.__GAME__ = game;`. Same line and comment as Saddle Shot. Use `import.meta.env.DEV` directly here (not `DEBUG.enabled`) so it's obvious to Vite and to readers that the line is stripped from builds.

### 5. `src/util/storage.js`

```js
export function loadString(key)          // string | null; null if missing or storage throws
export function saveString(key, value)   // boolean; false if storage throws
export function loadNumber(key, fallback = 0) // finite number, else fallback
```
- Every call is wrapped individually in try/catch. Accessing `window.localStorage` itself can throw (`SecurityError` in sandboxed iframes), so the property read sits inside the try too.
- No caching of "storage is broken". Each call is cheap, high-score writes only happen when the score beats the high, and caching would hide storage coming back.
- Errors are swallowed silently (no `console.warn`). A blocked-storage browser would otherwise log on every high-score point, and the e2e suite (IS-38) fails on console warnings.
- Call sites: `Title` and `Game.create` use `loadNumber(HIGH_SCORE_KEY)`, `Game.addScore` uses `saveString(HIGH_SCORE_KEY, String(score))`, `GameAudio` uses `loadString(AUDIO.muteKey) === "1"`, `toggleMute` uses `saveString`. In-memory state (registry `highScore`, `sound.mute`) is already the source of truth during a session, so nothing else changes for the "works in memory" requirement.

## Risks / Trade-offs

- [K now always kills in dev, which could surprise someone typing during play] → It's dev-only and documented in CLAUDE.md's Debug line; respawn invulnerability means a stray press costs one ship.
- [A future build mode other than `vite build` (e.g. a staging build) would also strip the tools] → Acceptable; that's the point. If needed later, `DEBUG.enabled` can also read a `VITE_DEBUG` env var.
- [No automated proof yet that production is clean] → Manual check against `npm run preview` in this change, plus `grep` for `__GAME__` in `dist/`; IS-38 adds the Playwright production spec.
- [Old `tools/tests` scripts still use the `window.Phaser` trap] → Already broken since IS-35; IS-38 rewrites them on `__GAME__`.

## Migration Plan

No data migration: storage keys and value formats are unchanged. Rollback is a revert of the branch.
