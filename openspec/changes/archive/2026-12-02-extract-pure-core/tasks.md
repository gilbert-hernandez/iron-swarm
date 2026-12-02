# Tasks

## 1. Random source

- [x] 1.1 Add `src/util/rng.js` per design.md decision 3 (`Rng` typedef, `seeded` mulberry32 from GH, `defaultRng`, `between`, `floatBetween`, `chance`, `pickWeighted` with `< 0` and the last-positive-weight fallback, `shuffle` on a copy) and `tests/rng.test.js`: same seed gives the same sequence, values stay in [0, 1), `between` is inclusive at both ends, `pickWeighted` frequencies over 10,000 seeded draws match the weights within ±2 %, zero-weight items are never picked, `shuffle` doesn't mutate its input. Verify `npm test` and `npm run typecheck` pass

## 2. Waves

- [x] 2.1 Add `src/rules/waves.js` (`loopSpeedMul`, `resolvePaths`, `slotsByType` from `FORMATION`, `validateWaves`) per design.md decision 6, and switch `WaveManager.buildPaths` to build splines from `resolvePaths` and its entry speed to `loopSpeedMul`; call `validateWaves` in dev builds with `console.warn`. Verify `npm run dev` loads wave 1 with no warnings
- [x] 2.2 Add `tests/waves.test.js`: the committed `waves.json` validates clean; speed × 1.15 per loop; mirrors flip x around 720; fixtures for a missing path, a mirror of a missing path, a mirror of a mirror, an unknown type, a count of 0, and too many beetles each produce one problem naming the wave and the detail. Verify `npm test` passes

## 3. Lives and high score

- [x] 3.1 Add `src/rules/lives.js` (`extraShipsEarned`, `addShip`) and `src/rules/score.js` (`updateHighScore`, `loadHighScore`, `saveHighScore`), and use them in `Game.addScore`, `Game.gainLife`, `Game` create and `Title`. Verify `npm run typecheck` passes and no scene calls `loadNumber`/`saveString` with `HIGH_SCORE_KEY` any more
- [x] 3.2 Add `tests/lives.test.js` (ships at 10k, 20k, 30k; a jump from 9,990 to 30,500 earns three; nothing past the cap from thresholds; the 1UP at 6 ships gives +2,000; config values match the `lives` spec) and `tests/score.test.js` (new high only when strictly higher; save/load round-trip and blocked-storage fallback with a stubbed `localStorage`, as `storage.test.js` does). Verify `npm test` passes

## 4. Power-ups

- [x] 4.1 Add `src/rules/powerups.js` (`KINDS`, `carrierChance`, `pickCarriers`, `rollDrop`, `collectSpread`, `SPREAD_AFTER_DEATH`) and use them in `PowerUps` (constructor takes `{ rng }`) and `Player.addSpread` / `die`; `Game` passes its `this.rng`. Verify `npm run typecheck` passes
- [x] 4.2 Add `tests/powerups.test.js`: chance 0.4 / 0.5 / 0.6 for loops 1 / 2 / 3, and 0.6 for loop 7; 0 or 1 carrier, never with 0 enemies, index always in range; seeded carrier rate ≈ chance over 10,000 waves; drops ≈ 50/50; spread climbs 0→4 then reports maxed with +1,000; death resets to 0; config values match the `powerups` spec. Verify `npm test` passes

## 5. Dives

- [x] 5.1 Add `src/rules/dives.js` (`diveRate`, `maxDivers`, `pickDiver`, `nextDiveGap`; speed from `loopSpeedMul` in `rules/waves.js`) and use them in `DiveController` (constructor takes `{ rng }`, `Game` passes its rng), with the path offsets in `startDive` switched to `between(this.rng, …)` / `chance(this.rng, 0.5)`. Verify `npm run typecheck` passes
- [x] 5.2 Add `tests/dives.test.js`: rate × 1.25 per loop; `maxDivers` + (loop − 1) capped at 5; wasps (weight 2.5) picked ≈ 2.5× as often as drones over seeded draws; an empty docked list picks nothing; gaps stay within 0.6–1.4 × 1000 / rate. Verify `npm test` passes

## 6. Boss

- [x] 6.1 Add `src/rules/boss.js` (`bossMaxHp`, `entersPhase2`, `defeatBonus`) and use them in `Boss.start`, `Boss.hit` and the defeat event. Verify `npm run typecheck` passes
- [x] 6.2 Add `tests/boss.test.js`: 60 HP in loop 1, 75 in loop 2, 90 in loop 3 (rounded); phase 2 at exactly half (30 of 60) and not at 31, and only once; defeat bonus 5,000 × loop; config values match the `boss` spec. Verify `npm test` passes

## 7. Effects randomness and the lint rule

- [x] 7.1 Switch `Starfield`, `Explosions`, `Enemy` (idle start frame) and `Audio` (detune) to `{ rng = defaultRng }` and the `rng.js` helpers. Verify `grep -rnE "Math\.random\(|Phaser\.Math\.(Between|FloatBetween|RND)|Array\.Shuffle" src` finds only `src/util/rng.js`
- [x] 7.2 Add the random-source selectors to `eslint.config.js` per design.md decision 7, sharing one `no-restricted-syntax` list with the input rule. Verify `npm run lint` passes, then temporarily add `Math.random()` to `src/systems/Player.js` and `Phaser.Math.Between(0, 1)` to `src/systems/Controls.js`, confirm both are reported with the rng message and the input rule still reports a test `this.input.keyboard` in `Player.js`, and revert

## 8. Docs

- [x] 8.1 CLAUDE.md: add a "Rules" line to Architecture (`src/rules/` is Phaser-free and unit-tested; the game calls it for the listed decisions; new rules go there with a test), add the random-source rule beside the Input rule (all randomness through `src/util/rng.js`, injected as `rng`; lint enforces it), and mention `score.js` under Storage. README: add `src/rules/` and `rng` to Project layout. Verify `npm run format:check` passes

## 9. Verification

- [x] 9.1 Run `npm run check`, `npm run coverage` and `npm run e2e`. All pass with no e2e changes, and the coverage report lists `src/rules/*.js` and `src/util/rng.js` with line coverage of 90 % or more
  - Done 2026-12-02: `npm run check` (232 unit tests, up from 148), `npm run e2e` (47 passed, 6.5 min, no e2e files touched). Coverage: `src/rules/*` and `src/util/rng.js` 100 % lines, 83–100 % branches. A headless dev load of wave 1 logged no `waves.json` warnings
- [x] 9.2 Manual check: run `npm run dev`, open http://localhost:5180 and play wave 1 to 2 (dives start after docking; carriers are random, 40 % of loop-1 waves, and only half drop spread, so a short session can easily show none). Then, in the browser console, run `__GAME__.scene.getScene('Game').powerUps.rng = () => 0` so every wave has a carrier and every drop is spread: check the halo, the capsule, spread up to MAX POWER (+1000), lose a ship (spread resets), then `?wave=6`: the Queen's bar, CORE BREACHED at half with a dropped capsule, QUEEN DESTROYED +5000, STAGE 7. Stars, explosions and sound detune look and sound as before. No console warnings or errors
  - Done 2026-12-02: Gilbert played it in the browser. No halos showed in a short natural run (expected odds); with the forced rng the halos and spread capsules appeared, and he approved

## 10. Finish

- [x] 10.1 Bump `package.json` to 0.3.0 and add the dated `CHANGELOG.md` section for IS-45 (closes the M2 Baseline milestone: seeded injectable random source, Phaser-free rule modules with unit tests, `waves.json` checked by a test, lint rule against direct randomness; no gameplay changes). Verify `npm test` passes
