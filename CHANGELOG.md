# Changelog

All notable changes to Iron Swarm are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). The version's only source is `package.json`.

## [0.4.0] - 2026-12-02

High scores on the Arcade leaderboard through Arcade Scores v1 (IS-46).

### Added

- `src/util/arcadeScores.js`: Arcade's Arcade Scores v1 client, copied unchanged from the Arcade repo (prettier-ignored, with an ESLint exemption for its id fallback) (IS-46).
- Each run is recorded once when it ends, at Game Over or by QUIT TO TITLE, under `arcade.scores.v1.iron-swarm` (slug `iron-swarm`, mode `default`). The entry has the score, play time without pauses, the version and `stats: { stage, loop, kills }`. Played inside Arcade, the run is posted to the game page for the leaderboard; standalone it's only stored (IS-46).
- A pre-0.4.0 high score (`ironswarm.highScore`) is copied in once as the best, without being sent to Arcade. The old key is kept (IS-46).
- Dev builds don't record runs that used `?wave=N` or the K kill key (IS-46).
- Unit tests for recording and the migration, and `e2e/highscore.spec.js` (best on Title, quit, migration, the framed post, debug runs, blocked storage) (IS-46).

### Changed

- The high score is saved at the end of a run instead of the moment it's passed; the HUD's HI still follows the score live. A run left by closing the tab isn't saved (IS-46).
- NEW HIGH SCORE! shows only when the new best was actually saved, so not when storage is blocked (IS-46).
- CLAUDE.md, the README and `docs/design.md` describe the high-score storage (IS-46).

## [0.3.0] - 2026-12-02

Pure game rules with unit tests, the last ticket of the M2 Baseline milestone (IS-45). No gameplay changes.

### Added

- `src/util/rng.js`: the game's only source of randomness. `seeded(seed)` (mulberry32, as in Gun Hands), `defaultRng` (`Math.random`) and `between`, `floatBetween`, `chance`, `pickWeighted`, `shuffle`. Systems take it as an `rng` option; `Game.rng` drives dives, carriers and drops (IS-45).
- `src/rules/`: Phaser-free rule modules the game now calls: `waves` (loop speed-up, mirror paths, `waves.json` validation), `lives` (extra ships and the cap), `powerups` (carrier chance and pick, drop table, spread and MAX POWER), `dives` (loop scaling, weighted diver, dive gap), `boss` (HP per loop, phase 2, defeat bonus) and `score` (high score and its storage) (IS-45).
- Unit tests for each rule module and for `rng.js`, including a check of the shipped `waves.json` (paths exist, mirrors resolve, groups fit the formation). The dev build also warns about `waves.json` problems in the console (IS-45).
- ESLint fails a direct `Math.random()`, `Phaser.Math.Between` / `FloatBetween` / `RND` or `Phaser.Utils.Array.Shuffle` anywhere in `src/` except `rng.js` (IS-45).

### Changed

- The carrier is picked with one roll and one random index instead of a shuffle, and dive and drop picks share one weighted helper. The odds are the same (IS-45).
- CLAUDE.md documents `src/rules/` and the randomness rule; the README's project layout lists them (IS-45).

## [0.2.1] - 2026-12-01

Baseline behaviour specs, the first ticket of the M2 Baseline milestone (IS-44). No gameplay changes.

### Added

- OpenSpec specs for the game as it plays today: `controls`, `waves`, `dives`, `boss`, `powerups`, `lives`, `audio`, `hud`, `game-feel`, `game-flow` and `background`, plus placeholder-texture and art-animation requirements in `assets`. Each was checked against the code and the e2e tests (IS-44).

### Changed

- `docs/design.md` now matches the game: formation sway ±30 px and breathe ±5 %, the Hive Queen's core hit area (48 × 48 px, 70 px below her centre), wave 1's entry paths and entry groups of 2–10. It points to `openspec/specs/` as the behaviour contract (IS-44).
- CLAUDE.md's architecture notes keep the code map and point to the specs for rules and numbers. The README points to the specs (IS-44).
- The `JUICE.popupMinPoints` comment no longer says bonuses get pop-ups (comment only) (IS-44).

## [0.2.0] - 2026-12-01

The release workflow, which ends the M1 MVP milestone (IS-43). No gameplay changes.

### Added

- `.github/workflows/release.yml`: pushing a `vX.Y.Z` tag checks it against `package.json` and the CHANGELOG, runs `npm run check`, builds and packages `iron-swarm-<version>.tar.gz` (the contents of `dist/` at its root) with a `.sha256`, and attaches both to a GitHub pre-release. It creates the release with the CHANGELOG section as notes if none exists, and ends the notes with an Install on Arcade block (`version`, `download_url`, `sha256` for Arcade's `config/games.php`). An attached archive is never replaced with different contents. Started by hand, it's a dry run that keeps the archive as a workflow artifact (IS-43).
- `npm run package` (build and package, repeatable: the same commit gives the same SHA-256), `npm run release:check` (is this commit ready to tag?) and `npm run release:archive` (the checks, then the same packaging) (IS-43).
- `scripts/release.js` (pure release rules) with `tests/release.test.js`, and `changelogSection` in `scripts/changelog.js` for the release notes (IS-43).

### Changed

- README "Releasing" covers the tag-to-Arcade steps. Iron Swarm is hosted on Arcade at arcade.hernandez.solutions/games/iron-swarm, with no subdomain of its own (IS-43).
- The audio licence is recorded in `public/assets/audio/README.md`, `ART-LICENSE.md` and the README: the pack is licensed to david and covers a free, publicly hosted web game (IS-42).

## [0.1.5] - 2026-11-30

Project docs in the house layout (IS-40). No gameplay changes.

### Added

- `ASSETS.md`: the art spec for every texture key (file, frame size, frame count, smooth or pixel, export scale), the export conventions, delivery steps and the audio keys. `tests/assets.test.js` fails if it disagrees with `asset-pack.json`, the files on disk or the pixel-filter list (IS-40).
- `tests/changelog.test.js` (the newest CHANGELOG version must equal `package.json`) and `tests/version.test.js` (the Title version label formats and the injected version), with the CHANGELOG parser in `scripts/changelog.js` for the release work (IS-40).
- `LICENSE` (MIT, code only) and `ART-LICENSE.md` (the artwork is copyright its artist, all rights reserved; the audio is a third-party pack) (IS-40).
- README sections: Requirements, a controls table for keyboard, gamepad and touch, Scripts, Ports, Continuous integration, Dev shortcuts, Version, Releasing, Project layout, Adding art, Workflow and License (IS-40).

### Changed

- CLAUDE.md is slimmed to the architecture notes, input rule, art pipeline and art direction, and points to the README, `ASSETS.md` and `docs/design.md` for the rest. References to art source folders that aren't in the repo are marked (IS-33) (IS-40).
- `docs/design.md` is marked approved (IS-1) (IS-40).
- The pixel-filter key list moved from `Preload` to `PIXEL_KEYS` in `src/config.js`, unchanged (IS-40).
- The audio README no longer names a local Windows path (IS-40).

## [0.1.4] - 2026-11-30

A pause menu (IS-39).

### Added

- Pause with Esc or P, pad Start, or the new pause icon in the HUD's top bar. The menu has RESUME and QUIT TO TITLE: tap a choice, or move with ↑/↓ (d-pad or stick) and pick with Space, Enter or A. Esc, P, Start or pad B resume, and the prompt names the resume input for the last device used (IS-39).
- Auto-pause when the tab is hidden or the window loses focus. The menu is still open when you come back, and keys or drags held at the time are released (IS-39).
- While paused everything freezes and the music drops to a low volume. Pause isn't available once the last ship is lost (IS-39).
- The Title controls panel shows the pause inputs, and `e2e/pause.spec.js` covers pause on all three devices, auto-pause and the edge cases (IS-39).

## [0.1.3] - 2026-11-29

Browser tests run anywhere and in CI (IS-38). No gameplay changes.

### Added

- Playwright browser tests in `e2e/` (`npm run e2e`): controls, waves, dives, boss, power-ups, audio, HUD and background, ported from the old scripts with every check kept. Each test records a video. They run against their own dev server (5181) and a fresh production build (5182) (IS-38).
- A production-build spec: no `window.__GAME__`, `?wave=6` starts at wave 1, K doesn't destroy the ship, and the Title label is the plain version (IS-38).
- `npm run balance` (autopilot runs reporting the stage reached, deaths by cause, and stage and boss times) and `npm run record` (a gameplay video from Title to Game Over), both against `npm run dev` (IS-38).
- CI runs the browser tests after the build, and keeps the report and videos for 14 days when a run fails (IS-38).

### Removed

- `tools/tests/`: the Windows-only `playwright-core` scripts and `bot.mjs`, replaced by `e2e/` and `scripts/` (IS-38).

## [0.1.2] - 2026-11-29

Code checks and CI, matching Saddle Shot and Gun Hands (IS-37). No gameplay changes.

### Added

- `npm run check` runs a Prettier format check, ESLint, a JSDoc type-check against Phaser 4.2.1's types, and the Vitest unit tests, stopping at the first failure. Each step also has its own script (`format`, `format:check`, `lint`, `typecheck`, `test`, `coverage`) (IS-37).
- A lint rule that fails any file other than `Controls.js` reading keys, pointers or gamepads from a scene's input plugin (IS-37).
- Unit tests for the `?wave=N` parser and the safe storage wrapper (IS-37).
- GitHub Actions CI: `npm ci`, `npm run check` and `npm run build` on every push and pull request (IS-37).
- `.git-blame-ignore-revs` listing the one-time reformat commit (IS-37).

### Changed

- Code style is now Prettier's (single quotes, two-space indents, width 120, trailing commas). Every source file was reformatted in one commit with no code changes (IS-37).
- Fields that systems set on enemies, the boss and its hit zones are now declared, so the type-check can follow them (IS-37).

### Removed

- The outdated hand-written `types/phaser.d.ts` and the old `jsconfig.json`; the type-check uses the types shipped with the `phaser` package (IS-37).

## [0.1.1] - 2026-11-29

Debug shortcuts are dev-only, and blocked browser storage no longer stops the game (IS-36).

### Added

- Dev builds expose the running game as `window.__GAME__` for browser tests; production builds don't define it (IS-36).

### Changed

- `?wave=N` and the K kill key work only on the dev server (`npm run dev`); production builds ignore both. The hand-edited `DEBUG.killKey` / `DEBUG.urlStartWave` flags are gone, so K is always on in dev (IS-36).
- The kill key goes through `Controls` instead of Game reading the keyboard directly (IS-36).

### Fixed

- `?wave=6` worked in release builds, letting players skip straight to the Hive Queen (IS-36).
- Invalid `?wave` values (letters, fractions, 0, 1, empty) are ignored and the game starts at wave 1 (IS-36).
- If the browser blocks `localStorage` (a sandboxed iframe, some private modes), the game no longer crashes: it runs with a high score of 0 and sound on, and just doesn't remember them. A corrupt saved high score now reads as 0 instead of `NaN` (IS-36).

## [0.1.0] - 2026-11-29

First versioned build: the MVP, moved onto npm + Vite.

### Added

- MVP (IS-1 to IS-18):
  - IS-1: Game design one-pager
  - IS-2: Project scaffold: portrait, Arcade physics, scenes
  - IS-3: Concept board: player fighter & bug armada (Adobe / Firefly)
  - IS-4: FX palette, bullets, muzzle flash, engine flame (Aseprite)
  - IS-5: Player movement and shooting (placeholder art)
  - IS-6: Player gunship final + 2-frame thrust (Adobe)
  - IS-7: Enemies: Drone, Wasp, Beetle, 2–4 frames each (Adobe)
  - IS-8: Formation, entry paths, WaveManager + waves.json
  - IS-9: Dive attacks and enemy fire
  - IS-10: Explosions S/M/L and hit spark (Aseprite)
  - IS-11: Starfield / nebula parallax background (Aseprite)
  - IS-12: Hive Queen boss sprite + damage states (Adobe)
  - IS-13: Boss fight: Hive Queen, 2 phases
  - IS-14: HUD: life icons, score font, wave badge, title logo (Aseprite)
  - IS-15: HUD, Title, GameOver polish + high score
  - IS-16: SFX hookup, juice and balance pass
  - IS-17: Power-ups + more lives (twin/spread kept; rapid fire and shield cut after the 2026-11-29 playtest)
  - IS-18: Power-up capsules (spread, 1UP) + carrier marker (Aseprite)
- Build version on the Title screen, bottom-right: `V0.1.0` in production, `V0.1.0-DEV  <commit>` on the dev server (IS-35).
- `package.json` (version 0.1.0) with `dev`, `build` and `preview` scripts; Vite dev server on port 5180, preview on 5182 (IS-35).

### Changed

- Housekeeping: git repo and private GitHub remote (IS-31), old `HB-n` ticket references renamed to `IS-n` (IS-32), OpenSpec set up (IS-34).
- Phaser comes from npm at exactly 4.2.1 (was `v4.0.0-rc.6` from a CDN) and is imported in each file that uses it (IS-35).
- Static assets moved from `assets/` to `public/assets/`; the game still loads them as `assets/…` (IS-35).
- `README.md` and `CLAUDE.md` describe the npm / Vite workflow (IS-35).

### Fixed

- Hit flashes on Beetles and the Hive Queen: `setTintFill()` is only a stub in Phaser 4.2.1, so it's now `setTint(0xffffff).setTintMode(FILL)` (IS-35).

### Removed

- Phaser Editor leftovers (`phasereditor2d.config.json`, `phaserjs_editor_scripts_base/`, `src/components/`, `events.txt`), `types/matter.d.ts`, the empty `_source/` folder, the empty preload asset pack and Boot's load of it, and the empty asset folders and `.gitkeep` files (IS-35).
- `*:Zone.Identifier` files are now ignored by git (IS-35).
