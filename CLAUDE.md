# CLAUDE.md

Guidance for Claude Code in this project. Read these first; this file doesn't repeat them:

- [`README.md`](README.md): requirements, controls, scripts, ports, code checks, browser tests, dev shortcuts, version, releasing, project layout, adding art, the OpenSpec ↔ Vikunja workflow.
- [`ASSETS.md`](ASSETS.md): every texture key with its file, size, frame count and filter, plus the export conventions.
- `openspec/specs/`: the source for behaviour (controls, waves, dives, boss, powerups, lives, audio, hud, game-feel, game-flow, background, pause, assets, and the tooling specs). Change behaviour through an OpenSpec change. `openspec/config.yaml`: project context and proposal/task rules.
- [`docs/design.md`](docs/design.md): the one-page game design with the full control mapping, kept in step with the specs.

## Architecture

Plain JavaScript ES modules, Vite, Phaser 4.2.1 imported from npm in each file that uses it. Scenes in `src/scenes/` are hand-written (no Scene Editor, no `.scene` files). Systems talk through scene events; state shared with the HUD goes through the game registry. Tunables live in `src/config.js`, never inline.

- **Scenes:** inline `Boot` (`src/main.js`) → `Preload` → `Title` → `Game` (+ `HUD` overlay, + `Pause` over both) → `GameOver`.
- **Screens** (layout in the `hud` and `game-flow` specs): HUD reads everything from the registry and listens to Game's `bonus`, `powerup`, `extra-life`, `boss-start` and `boss-phase2` for banners; the boss bar crops `hud-boss-fill` to `bossHp / bossMax`. Title's score table is built from `ENEMIES` points and `BOSS.defeatBonus`.
- **Registry keys:** `score`, `lives`, `highScore` (follows the score live), `newHigh` (set by `Game.endRun()`: a new best was saved), `stage` (counts up forever), `loop`, `bossHp`, `bossMax`, `pwrSpread`, `muted`, `inputDevice`.
- **Storage:** only through `src/util/storage.js` (`loadString`, `saveString`, `loadNumber`), which never throws, except high scores. Keys: `ironswarm.muted`; `arcade.scores.v1.iron-swarm` (high scores, Arcade Scores v1, IS-46); `ironswarm.highScore` (pre-0.4.0, only read by the migration).
- **High scores (Arcade Scores v1, IS-46; contract in `~/Arcade/docs/high-scores.md`):** `src/util/arcadeScores.js` is Arcade's client copied **unchanged** (prettier-ignored, ESLint randomness exemption): never edit it, re-copy it from Arcade. Everything Iron Swarm-specific is in `src/rules/score.js` (slug `iron-swarm`, mode `default` in `ARCADE_SCORES`). `Game.endRun()` records each run once, at Game Over or from Pause's QUIT TO TITLE, with `timeMs` (play time from `update`), `stats: { stage, loop, kills }`; framed by Arcade the client posts it to the parent page. Dev runs that used `?wave=N` or K (`Game.debugUsed`) aren't recorded. `Preload` calls `migrateLegacyHighScore()` once per load.
- **Rules (`src/rules/`):** Phaser-free pure functions for the game's rule decisions, each with a Vitest file in `tests/`: `waves` (`loopSpeedMul`, `resolvePaths`, `validateWaves`; `npm test` checks `waves.json`), `lives` (`extraShipsEarned`, `addShip`), `powerups` (`carrierChance`, `pickCarriers`, `rollDrop`, `collectSpread`), `dives` (`diveRate`, `maxDivers`, `pickDiver`, `nextDiveGap`), `boss` (`bossMaxHp`, `entersPhase2`, `defeatBonus`), `score` (`updateHighScore`, `loadHighScore`, `recordRun`, `migrateLegacyHighScore`). Systems and scenes call them; numbers default to `src/config.js`. A new rule or a rule change goes here with a test, never inline in a Phaser class.
- **Enemies:** `Enemy` is an Arcade sprite with `type`, `hp`, `slot` and `state` (`entering` → `docked` → `diving` → `entering` → `docked`). `points` is the formation value when docked, the diving value otherwise. `hit()` returns true on a kill; beetles switch to `enemy-beetle-damaged` on the first hit.
- **Formation:** the slot grid (`FORMATION`). `takeSlots()` assigns slots centre-first; `slotPos(i)` is a slot's live position with sway and breathe.
- **WaveManager:** reads `waves.json` (`paths`: spline points or `{ "mirror": name }`; `waves[].groups`: `type`, `count`, `paths`). Events: `enemy-spawned`, `wave-start`, `wave-arrived`, `wave-cleared` (wave, noMiss), `boss-start` after the last wave. When the Queen dies Game calls `waves.nextLoop()`.
- **DiveController:** enabled on `wave-arrived`, off on `wave-start`/`boss-start`; tunables in `DIVES` and per-type `ENEMIES` (`weight`, `diveSpeed`, `shots`). `startDive(e)` sets `state = 'diving'` (Boss uses it for summons); at the path's end it sets the enemy back to `entering` and WaveManager homes it. Own `enemy-bullet` pool. Events: `enemy-dive`, `enemy-fired`.
- **Player:** `canBeHit` = alive and not invulnerable; every collision checks it. `spread` (0–4) indexes `POWERUPS.spread`; `fire()` caps at `PLAYER.maxShots` volleys; `addSpread()` returns false at max; `die()` resets spread. Owns two flame sprites and a muzzle flash placed by `syncFx()` on `postupdate`.
- **Boss (Hive Queen):** modes off → entering → fight ⇄ warn → dive (phase 2) → dying. Only `coreZone` (the furnace mouth, `BOSS.core`, y +70 from the sprite centre) takes damage; the two `armourZones` block shots with a spark. **New boss art must keep the mouth there, or `BOSS.core`/`armour` must move with it.** `vulnerable` is true in fight, warn and dive. HP goes to `bossHp`/`bossMax`. Own bullet pool. Events: `boss-start`, `boss-hit`, `boss-phase2`, `boss-fired`, `boss-summon`, `boss-defeated`.
- **PowerUps:** picks the carrier's spawn index on `wave-start` and marks it (`e.carrier`, `fx-carrier` halo) on `enemy-spawned`. Game emits `enemy-killed` before the destroy so a carrier can drop. Also drops on `wave-cleared` (last wave) and `boss-phase2`. `drop(kind, x, y)` is callable from tests. Events: `powerup`, `powerup-dropped`.
- **Lives:** `Game.addScore()` awards threshold ships; every ship goes through `Game.gainLife(cappedBonus)` (emits `extra-life`, or `bonus` at the cap). `Game.hitPlayer()` handles death, respawn and `gameOverPending`.
- **Explosions:** `play("s"|"m"|"l"|"spark", x, y)` and `chain()`. Uses the `explosion-s/m/l` and `hit-spark` animations when they exist; particle bursts are the fallback.
- **Juice:** `Game.hitStop(ms)` freezes physics, tweens and the scene clock (particles and sound keep going), plus shake, flash and `Game.popup()` (`JUICE`).
- **Audio:** one `GameAudio` per scene. `play(role)` (volume, `gap` rate limit, random `detune` from `AUDIO.sfx`); `music("title"|"waves"|"boss")` cross-fades in the global sound manager, so it survives scene changes; `duckMusic(on)` for pause, cleared by `stopMusic()`. Mute is global, saved and mirrored to `muted`. Game wires sounds to scene events.
- **Pause:** `Game.openPause()` pauses Game and HUD and launches `Pause`; RESUME → `Game.closePause()`; QUIT TO TITLE stops Game and HUD. Scene pause freezes everything, so new systems need no pause code. Also opened on Phaser's `HIDDEN` and `BLUR`. Refused while `gameOverPending` or when Game isn't running. Menu input waits `PAUSE.inputDelay`. For tests: `scene.time.now` keeps advancing while paused, so measure freezes with a timer's elapsed time.
- **Debug (dev only, `DEBUG.enabled` from `import.meta.env.DEV`):** `?wave=N`, the K kill key (`Controls.onDebugKill`, keyboard-only: the one exception to the all-three-devices rule) and `window.__GAME__`. Production ignores all of them, and `e2e/production.spec.js` checks it.

## Input rule

All input goes through `Controls` (one per scene). Never read keys, pointers or pads in scenes or systems; ESLint fails `this.input.keyboard`, `.gamepad`, `.activePointer`, `.on(…)` and the like outside `Controls.js`.

- New actions go in `Controls`, wired for **keyboard, gamepad and touch**.
- Use `controls.confirmLabel()` / `pauseLabel()` for prompts so they match the last device.
- Touches starting in the top band (`CONTROLS.uiBand`, 80 px) are for UI buttons (`addMuteButton`, `addPauseButton`) and never steer or confirm.
- `controls.onMenu`, `onPause` and `release()` serve the pause menu. ↑/↓ only move menu selections. Movement is ← / → only (WASD was tried and dropped after the user tested it).

## Randomness rule

All randomness goes through `src/util/rng.js`: an `Rng` is `() => number` in [0, 1), with `between`, `floatBetween`, `chance`, `pickWeighted` and `shuffle` helpers, `seeded(seed)` for tests and `defaultRng` (`Math.random`) for play. ESLint fails `Math.random()`, `Phaser.Math.Between`/`FloatBetween`/`RND` and `Phaser.Utils.Array.Shuffle` anywhere else in `src/`.

- A system that needs randomness takes `{ rng = defaultRng }` in its constructor and keeps `this.rng`.
- `Game.rng` is the gameplay source, passed to `DiveController` and `PowerUps`. Effects (`Starfield`, `Explosions`, `Enemy` idle frames, `Audio` detune) keep their own default, so a seeded run isn't shifted by particle counts.
- Rule functions take the rng as an argument; tests pass `seeded(n)`.

## Art pipeline

- **Placeholder-first:** `Placeholders.js` draws a texture only if its key isn't loaded. Final art goes into `asset-pack.json` under the **same key**, with no code change. A new key also needs a row in `ASSETS.md` (`npm test` checks the pack, the doc and the files agree).
- **Smooth vs pixel:** Adobe ships, enemies and boss are smooth spritesheets in `public/assets/spritesheets/`. Aseprite art (bullets, FX, power-ups, HUD, logo, background) is exported at ×2/×3 and listed in `PIXEL_KEYS` (`src/config.js`) for NEAREST filtering. Scale pixel art by whole numbers only.
- **Animations:** `Preload` creates a looping animation named after each multi-frame spritesheet key (fps there). Aseprite sheets go through `createFromAseprite`, and each tag is named after its key (except the older `muzzle` and `flame`). `Enemy.playIdle(key)` / `Boss.playIdle(key)` restart the loop after `setTexture`, which stops it on its own. `PowerUps.firstFrame()` starts sprites on frame `"0"` so the sheet's base frame doesn't squash `setDisplaySize`.
- **UI text:** `uiText(scene, x, y, text, { color: UI.x, scale })` (whole-number scales); change it with `setUiText` / `setUiColor`. `registerUiFont` turns `font-score` into a RetroFont; `FONT.chars` in `src/systems/UiText.js` must match `FONT_CHARS` in `IronSwarm Art/HB-14/_source/hud.mjs` (attached to IS-33; checked equal 2026-12-02). Upper case, digits and `!+-.:?/x` only; other characters are mapped onto that set.
- **Background:** `Starfield` scrolls the three `bg-*` layers as TileSprites at depths -12…-10 (speeds in `LAYERS`, whole-pixel positions) and falls back to code-drawn dots if they're missing.
- **Sources:** the art build scripts are in `IronSwarm Art/HB-NN/_source/` (`*.mjs` → `build-aseprite.lua` → re-export with `aseprite_export_sheet` and `packFile: public/assets/asset-pack.json`), kept out of the repo as zips attached to IS-33 in Vikunja (`IronSwarm Art.zip` and `IronSwarm Art - HB-12.zip`; unzip both into one `IronSwarm Art/` folder). `HB-n` there is the same ticket as `IS-n`. The game ships `HB-6/player-ship-bright.png` as `player-ship.png`.

## Art direction (locked on IS-3, 2026-11-27)

- **World, ships, enemies and boss: concept B "Ironswarm".** Clockwork insect war machines with riveted brass and gunmetal plates, blade wings, glowing furnace cores and red optic eyes. The player ship is an olive gunship. Palette: `COLORS` in `src/config.js`.
- **UI: concept A "Biohive" palette.** HUD, menus, text and panels: void/chitin panels, plate borders, biolume green accent, amber score, pearl text, plasma prompts, flesh for danger. Palette: `UI` in `src/config.js`. Don't use UI colours on gameplay sprites or sprite colours on UI.
- Reference sheets: `IronSwarm Art/HB-3/hb3_concept_b.png` (sprites) and `hb3_concept_a.png` (UI palette), in the zips attached to IS-33.
