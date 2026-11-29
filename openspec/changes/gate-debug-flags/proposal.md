# Proposal: gate-debug-flags

## Why

Vikunja: IS-36. Target version: **0.1.1**.

Iron Swarm's debug shortcuts are hand-edited constants in `src/config.js`, and one of them is on right now: `DEBUG.urlStartWave` is `true`, so any player can type `?wave=6` and skip straight to the Hive Queen in a release build. Saddle Shot and Gun Hands gate their debug input on `import.meta.env.DEV`, so a build can't ship with it by mistake. Iron Swarm also has no way for browser tests to reach the game since the Vite move (IS-35 broke the `window.Phaser` setter trap the old `tools/tests` scripts used), and IS-38 needs that hook. Separately, every `localStorage` call is unguarded, so a browser that blocks storage (a sandboxed iframe on an embed site, some private modes) throws on Title and in Game, and the game never starts. This has to be fixed before publishing (IS-20).

## What Changes

- **Debug shortcuts become dev-only.** `?wave=N` and the K kill key work in `npm run dev` and do nothing in a production build. The hand-edited `DEBUG.killKey` / `DEBUG.urlStartWave` booleans are removed; `DEBUG.enabled` is derived from `import.meta.env.DEV`, as in Saddle Shot.
- **K goes through `Controls`.** Game no longer reads the keyboard directly; `Controls` exposes a dev-only kill action, per the project's input rule.
- **`?wave=N` is parsed in one small pure function** that ignores junk (non-numbers, fractions, values below 2), so a bad URL starts at wave 1. Values past the boss already clamp to the Hive Queen in `WaveManager.skipTo`.
- **Test hook.** Dev builds set `window.__GAME__` to the `Phaser.Game`, exactly as Saddle Shot does. Production builds don't define it.
- **Safe storage.** A small `src/util/storage.js` wraps `localStorage` reads and writes in try/catch. The high score (Title, Game) and the mute setting (Audio) use it and fall back to defaults (0, unmuted) when storage is blocked. The game stays fully playable; nothing is saved.
- **Docs.** Remove the "Temporary code to remove" section from `CLAUDE.md`, and update the Debug line to say the shortcuts are dev-only (and mention K and `__GAME__`).
- **BREAKING (dev/test only):** K now kills the player in every dev session, not only when a flag is flipped. Production players lose `?wave=N`, which was never meant for them.

## Non-goals

- A production Playwright spec proving `__GAME__` and the debug keys are absent, and porting `tools/tests` to the hook (IS-38). This change is checked manually against `npm run preview`.
- Vitest unit tests for the wave parser and storage wrapper (Vitest arrives with IS-37/IS-40). The functions are written to be testable then.
- Type declarations for `window.__GAME__`, `checkJs`, lint rules (IS-37).
- New debug features (scene labels, on-screen debug hint, more shortcut keys). Saddle Shot has them; Iron Swarm can add them later if needed.
- Migrating or renaming the existing storage keys (`ironswarm.highScore`, `ironswarm.muted`). Saved scores and mute settings carry over unchanged.
- Gameplay, balance or art changes.

## Capabilities

### New Capabilities

- `dev-tools`: debug shortcuts (`?wave=N`, K) and the `window.__GAME__` test hook, available only in dev builds.
- `saved-data`: the high score and mute setting persist in `localStorage` when it works, and the game runs with defaults when it doesn't.

### Modified Capabilities

None. `project-setup` and `versioning` are unchanged.

## Impact

- **New files:** `src/util/storage.js`, `src/util/debug.js` (wave parser).
- **Edited:** `src/config.js` (`DEBUG`), `src/main.js` (`__GAME__`), `src/systems/Controls.js` (dev kill action), `src/scenes/Game.js` (debug wiring, storage), `src/scenes/Title.js` and `src/systems/Audio.js` (storage), `CLAUDE.md`, `CHANGELOG.md`, `package.json` (0.1.1).
- **Dependencies:** none.
- **Tests:** `tools/tests` stay out of action until IS-38; their `?wave=6` loads keep working against the dev server.
