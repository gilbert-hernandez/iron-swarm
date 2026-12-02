# Proposal: extract-pure-core

## Why

Vikunja: IS-45. Target version: **0.3.0**. This is the last ticket of the M2 Baseline milestone, so it bumps the minor (the ticket says 0.2.2, but it was written before the milestones existed; the Greenlight plan starts at 0.3.1).

The game's rules can't be unit-tested today. They live inside Phaser systems and scenes (`Game.addScore`, `PowerUps.onWaveStart`, `DiveController.launch`, `Boss.start`…), and their randomness is unseeded: `Math.random` in `PowerUps`, `DiveController` and `Starfield`, and `Phaser.Math.Between` / `FloatBetween` / `Utils.Array.Shuffle` in `DiveController`, `PowerUps`, `Enemy`, `Explosions` and `Audio`. Only `config.js`, `Formation.js` and `src/util/` load without Phaser, so `npm test` covers tooling and storage, not gameplay. IS-44 wrote the rules down as specs; this change makes the important ones checkable in milliseconds by `npm test`, the way Gun Hands tests its `*/rules.js`, before the Greenlight tickets start changing them.

## What Changes

- A seeded, injectable random source (`src/util/rng.js`): mulberry32 `seeded(seed)`, the default `Math.random`, and helpers for ranges, chances, weighted picks and shuffles. Systems take it as a constructor option instead of calling `Math.random` or Phaser's random helpers.
- Phaser-free rule modules in `src/rules/`, each with a Vitest file:
  - `waves.js`: mirror-path resolution and `waves.json` validation (every path exists, mirrors point at real point lists, each wave's groups fit the formation's slots for their type).
  - `lives.js`: extra-ship thresholds (10k, then every 10k), the 6-ship cap, the capped bonus.
  - `powerups.js`: carrier chance per loop, picking the carrier, the drop table, spread levels, MAX POWER and the reset on death.
  - `dives.js`: per-loop `diveRate` / `maxDivers` / speed scaling, weighted diver choice, the gap between dives.
  - `boss.js`: HP per loop, the phase-2 threshold, the defeat bonus per loop.
  - `score.js`: the high-score update and its load/save through `storage.js`.
- The systems and `Game` call these modules instead of carrying the logic inline. Numbers stay in `src/config.js`.
- ESLint fails a direct `Math.random()` call or Phaser random helper anywhere in `src/` except `src/util/rng.js`, the same way it guards input.
- CLAUDE.md and the README describe `src/rules/` and the random-source rule.
- Version 0.3.0 with its CHANGELOG section.

## Non-goals

- Any change to gameplay, tuning or `waves.json`. Every gameplay spec stays as written; the e2e suite must pass unchanged.
- A `?seed=` dev flag or seeded e2e runs. The random source makes it possible; adding it is a separate ticket if wanted.
- Moving rendering, physics, tweens or path following out of Phaser. Only rule decisions move.
- Unit tests for scenes or for the Phaser systems themselves; the e2e suite keeps covering those.
- A coverage threshold. Coverage stays report-only (`project-setup`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-setup`: ADDED requirements that the game rules are unit-tested without the engine, that `waves.json` is checked by a test, and that all randomness comes from one replaceable, seedable source enforced by lint.

## Impact

- New: `src/util/rng.js`, `src/rules/{waves,lives,powerups,dives,boss,score}.js`, `tests/{rng,waves,lives,powerups,dives,boss,score}.test.js`.
- Changed: `src/systems/{WaveManager,DiveController,PowerUps,Player,Boss,Starfield,Enemy,Explosions,Audio}.js`, `src/scenes/{Game,Title}.js`, `eslint.config.js`, `CLAUDE.md`, `README.md`, `package.json` (0.3.0), `CHANGELOG.md`.
- No new dependencies. No asset or data changes. `npm run check` and `npm run e2e` must pass, and `npm run coverage` must show the new modules covered.
