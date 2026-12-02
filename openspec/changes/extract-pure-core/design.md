# Design: extract-pure-core

## Context

See proposal.md (Why). Current state that shapes the approach:

- `src/config.js`, `src/systems/Formation.js` and `src/util/*` already import nothing from Phaser; everything else does (`import Phaser from 'phaser'`), so Vitest can't load it without a canvas.
- The rule logic is spread through Phaser classes:
  - `Game.addScore` / `gainLife`: high score, extra-ship thresholds, the cap.
  - `PowerUps.onWaveStart` / `rollKind` / `collect`: carrier chance and choice, drop table, MAX POWER.
  - `Player.addSpread` / `die`: spread level, reset.
  - `DiveController.rate` / `maxDivers` / `speedMul` / `launch` / `update`: loop scaling, weighted diver choice, dive gap.
  - `Boss.start` / `hit` / defeat: HP per loop, phase 2 at half HP, `defeatBonus × loop`.
  - `WaveManager.buildPaths`: mirror resolution (builds `Phaser.Curves.Spline` directly).
- Random calls: `Math.random` ×8 and `Phaser.Math.Between` / `FloatBetween` / `Utils.Array.Shuffle` in DiveController, PowerUps, Starfield, Enemy (idle start frame), Explosions (particle jitter) and Audio (detune).
- Gun Hands' pattern: `src/<area>/rules.js` pure functions that take `rng: () => number`, systems hold `this.rng = Math.random`, tests use `tests/rng.js` `seeded()` (mulberry32).
- The ESLint input rule (`no-restricted-syntax` scoped to `src/**` minus `Controls.js`) is the precedent for enforcing an architecture rule in lint.

## Goals / Non-Goals

**Goals:**
- Every rule listed in the spec is a pure function with a Vitest test, and the game calls that function.
- One random-source type (`() => number`), injectable everywhere, seedable in tests, enforced by lint.
- Zero behaviour change: same numbers, same odds, e2e untouched.

**Non-Goals:**
- Making whole systems Phaser-free or testable (state machines, movement, collisions stay in Phaser classes).
- Seeding production or dev runs (no `?seed=` flag in this change).
- Moving numbers out of `config.js` or changing them.

## Decisions

### 1. Rule modules in `src/rules/<area>.js`, not `src/<area>/rules.js`

Iron Swarm's code is laid out by kind (`scenes/`, `systems/`, `util/`), not by feature as in Gun Hands. One `src/rules/` folder with `waves.js`, `lives.js`, `powerups.js`, `dives.js`, `boss.js`, `score.js` fits that layout and keeps the "Phaser-free" boundary visible in one place. Tests follow the existing flat `tests/<name>.test.js` convention.

*Alternative:* `src/systems/<name>Rules.js` beside each system. Rejected: mixes Phaser and non-Phaser files in one folder, which makes the boundary easy to break silently.

### 2. Rules take numbers as arguments, defaulting to `config.js`

Each function takes the tunables it needs as parameters with the `config.js` value as the default, e.g. `bossMaxHp(loop, base = BOSS.hp, perLoop = BOSS.hpLoopMul)`. Systems call them with defaults. Tests check the real config against the spec numbers (10,000 / 10,000 / 6 ships, 60 HP +25 % per loop…) **and** feed synthetic numbers to test edge cases without depending on tuning. `config.js` is already Phaser-free, so importing it is safe.

*Alternative:* pass a whole config object (GH style `rollDrop(typeId, dropChance, rng)`). Equivalent; defaults make the call sites in systems shorter and keep their diffs small.

### 3. Random source: `src/util/rng.js`

- `/** @typedef {() => number} Rng */` returning [0, 1).
- `seeded(seed)`: mulberry32, copied from GH's `tests/rng.js` so all three games share the generator.
- `defaultRng`: `Math.random` (the only reference to it in `src/`).
- Helpers that take the rng first: `between(rng, min, max)` (integers, inclusive, like `Phaser.Math.Between`), `floatBetween(rng, min, max)`, `chance(rng, p)`, `pickWeighted(rng, items, weightOf)`, `shuffle(rng, array)` (Fisher–Yates on a copy).

It lives in `src/util/` (not `tests/`) because the game itself uses it. Tests import `seeded` from there.

**Injection:** each system that draws random numbers takes `{ rng = defaultRng }` in its constructor options and keeps `this.rng`. `Game` creates one `this.rng = defaultRng` and passes it to `DiveController` and `PowerUps` (the gameplay systems). Effect-only users (`Starfield`, `Explosions`, `Enemy`'s idle start frame, `Audio` detune) take the same option but keep the default, so a seeded gameplay sequence isn't shifted by how many particles happened to spawn. A later `?seed=` ticket only has to change `Game`'s one line.

*Alternative:* `Phaser.Math.RND` (Phaser's seedable generator). Rejected: it pulls Phaser into the rule modules, which is exactly what this change removes, and it's a global, not injectable.

### 4. Weighted picks use one helper with `< 0`

`DiveController.launch` subtracts weights and stops on `roll <= 0`; `PowerUps.rollKind` stops on `r < 0`. They differ only when the roll lands exactly on a boundary (probability ≈ 0 with a float roll). Both move to `pickWeighted`, which uses `< 0` and falls back to the last item with weight > 0 (guarding float rounding). Odds are unchanged.

### 5. Carrier choice keeps its shape

Today: one roll `rng() < chance` decides 0 or 1 carriers, then `Shuffle` of all spawn indices takes the first. The new `pickCarriers(total, chance, rng)` returns a `Set` with 0 or 1 index: one `chance` roll, then `between(rng, 0, total - 1)`. A uniform index is the same distribution as "first of a shuffle", with one draw instead of `total`. Returns an empty set when `total` is 0.

### 6. What each module exports

- `waves.js`: `loopSpeedMul(loop)` (the `waves` spec's entry speed per loop; dives and the Queen use the same multiplier), `resolvePaths(defs, width)` → `{ name: [x, y][] }` (mirrors flipped; `WaveManager.buildPaths` turns these into splines) and `validateWaves(data, { slotsByType, types })` → `string[]` of problems (empty = valid). The formation's slots per type come from a small Phaser-free helper over `FORMATION.rowTypes` / `rowCols`. `WaveManager` calls `validateWaves` in dev builds and logs problems with `console.warn`, like `Formation.takeSlots` already does.
- `lives.js`: `extraShipsEarned(score, next, every)` → `{ count, next }`; `addShip(lives, cappedBonus, maxLives)` → `{ lives, bonus }` (named so it doesn't shadow `Game.gainLife`).
- `powerups.js`: `KINDS`, `carrierChance(loop, table)`, `pickCarriers(total, chance, rng)`, `rollDrop(rng, weights)`, `collectSpread(level, maxLevel, maxBonus)` → `{ level, bonus }` (used by `Player.addSpread`, which keeps its true/false result), `SPREAD_AFTER_DEATH` (0, used by `Player.die`). `PowerUps` keeps `carrierAt` and `rollKind()`, which the e2e tests call.
- `dives.js`: `diveRate(base, loop)`, `maxDivers(base, loop)`, `pickDiver(docked, rng)` (weights from each enemy's `def.weight`), `nextDiveGap(rate, rng)` (1000 / rate × 0.6–1.4).
- `boss.js`: `bossMaxHp(loop)`, `entersPhase2(hp, maxHp, phase)`, `defeatBonus(loop)`.
- `score.js`: `updateHighScore(score, high)` → `{ high, isNew }`, `loadHighScore()`, `saveHighScore(n)` over `storage.js` with `HIGH_SCORE_KEY`. `Game` and `Title` use them instead of calling `loadNumber` / `saveString` with the key.

Dive **path shapes** (the per-type spline points in `startDive`) stay in `DiveController`: they mix the player's live position and screen geometry, and the `dives` spec already covers them through e2e. Their random offsets switch to `between(this.rng, …)`.

### 7. Lint rule

A second `no-restricted-syntax` entry for `src/**/*.js`, ignoring `src/util/rng.js`:
- `CallExpression[callee.object.name="Math"][callee.property.name="random"]`
- `MemberExpression[object.property.name="Math"][property.name=/^(Between|FloatBetween|RND)$/]` (`Phaser.Math.Between` etc.)
- `MemberExpression[property.name="Shuffle"]` under `Utils.Array`
Message: "Draw random numbers through src/util/rng.js (injectable, seedable)."

ESLint applies one `no-restricted-syntax` value per file (later config objects replace earlier ones), so the input selector and the random selectors go into a single shared list, with each config block that needs it spreading that list. `Controls.js` still gets the random selectors.

## Risks / Trade-offs

- [A refactor changes behaviour without failing a test] → Rules are moved with their numbers and comparisons verbatim; unit tests pin the spec numbers; `npm run e2e` (which covers waves, dives, carriers, boss phases, lives) must pass unchanged; plus a manual play-through to the Queen.
- [Weighted-pick boundary change (Decision 4) or carrier draw change (Decision 5)] → Both are distribution-identical; a test draws 10,000 seeded picks and checks the observed frequencies against the weights within a tolerance.
- [Lint selectors miss a variant (e.g. `const { random } = Math`)] → Accepted: the rule catches the common forms; review catches the rest. A lint fixture test isn't added (the input rule has none either).
- [More indirection for small rules] → Kept to plain functions with JSDoc; no classes, no registries.

## Migration Plan

Single PR on `is-45-extract-pure-core`, one commit per task group so each step can be bisected. Rollback is reverting the merge; no data, save or asset format changes, so old saves (`ironswarm.highScore`) keep working.
