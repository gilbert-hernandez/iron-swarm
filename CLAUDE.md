# CLAUDE.md

Guidance for Claude Code in this project. Read these first; this file doesn't repeat them:

- [`README.md`](README.md): requirements, controls, scripts, ports, code checks, browser tests, dev shortcuts, version, releasing, project layout, adding art, the OpenSpec ↔ Vikunja workflow.
- [`ASSETS.md`](ASSETS.md): every texture key with its file, size, frame count and filter, plus the export conventions.
- [`docs/design.md`](docs/design.md): game rules, the full control mapping and the numbers.
- `openspec/config.yaml`: project context and proposal/task rules. `openspec/specs/`: behaviour specs (IS-44 will turn most of the architecture notes below into specs; trim them here when it does).

## Architecture

Plain JavaScript ES modules, Vite, Phaser 4.2.1 imported from npm in each file that uses it. Scenes in `src/scenes/` are hand-written (no Scene Editor, no `.scene` files). Systems talk through scene events; state shared with the HUD goes through the game registry. Tunables live in `src/config.js`, never inline.

- **Scenes:** inline `Boot` (`src/main.js`) → `Preload` → `Title` → `Game` (+ `HUD` overlay, + `Pause` over both) → `GameOver`.
- **Screens:** HUD top band: score (amber, left), HI (centre), pause and speaker icons (right); bottom row: reserve-ship icons (`lives - 1`, left), `STAGE n` (right); STAGE n banners on the wave badge, other banners in the font at ×2; the boss bar under the band with `hud-boss-fill` cropped to HP. Title: logo plus an attract loop that swaps the middle panel every 6 s between high score + controls and the score table (from `ENEMIES` points and `BOSS.defeatBonus`), and the version label in a corner. GameOver: score vs HI and a flashing NEW HIGH SCORE.
- **Registry keys:** `score`, `lives`, `highScore`, `newHigh`, `stage` (counts up forever), `loop`, `bossHp`, `bossMax`, `pwrSpread`, `muted`, `inputDevice`.
- **Storage:** only through `src/util/storage.js` (`loadString`, `saveString`, `loadNumber`), which never throws. Keys: `ironswarm.highScore`, `ironswarm.muted`.
- **Enemies:** `Enemy` is an Arcade sprite with `type`, `hp`, `slot` and `state` (`entering` → `docked` → `diving` → `entering` → `docked`). `points` is the formation value when docked, the diving value otherwise. `hit()` returns true on a kill; beetles switch to `enemy-beetle-damaged` on the first hit.
- **Formation:** the 10×5 slot grid (`FORMATION`), sway, and a breathe once every enemy has docked. `slotPos(i)` is a slot's live position.
- **WaveManager:** reads `waves.json` (`paths`: spline points or `{ "mirror": name }`; `waves[].groups`: `type`, `count`, `paths`). Events: `enemy-spawned`, `wave-start`, `wave-arrived`, `wave-cleared` (+500 if no ship lost), `boss-start` after the last wave. When the Queen dies Game calls `waves.nextLoop()`.
- **DiveController:** starts after `wave-arrived` + `DIVES.startDelay`; picks docked enemies weighted by `ENEMIES[type].weight` at the wave's `diveRate` up to `maxDivers` (scaled per loop); per-type dive splines; aimed `enemy-bullet` shots (pool of 6). Survivors exit the bottom, re-enter from the top and re-dock. Ramming kills both. Events: `enemy-dive`, `enemy-fired`.
- **Player:** `canBeHit` = alive and not invulnerable; every collision checks it. `spread` (0–4) indexes `POWERUPS.spread`; `fire()` caps at `PLAYER.maxShots` volleys; `addSpread()` returns false at max (+1000 MAX POWER); `die()` resets spread. Owns two flame sprites and a muzzle flash placed by `syncFx()` on `postupdate`.
- **Boss (Hive Queen):** modes off → entering → fight ⇄ warn → dive (phase 2) → dying. Only `coreZone` (the furnace mouth, `BOSS.core`, y +70 from the sprite centre) takes damage; the two `armourZones` block shots with a spark. **New boss art must keep the mouth there, or `BOSS.core`/`armour` must move with it.** Phase 2 at ≤50 % HP. Own bullet pool. Events: `boss-start`, `boss-hit`, `boss-phase2`, `boss-fired`, `boss-summon`, `boss-defeated`.
- **PowerUps:** on `wave-start` rolls `POWERUPS.carrierChance[loop]` for 0–1 carrier; sets `e.carrier` and an `fx-carrier` halo on `enemy-spawned`. Game emits `enemy-killed` before the destroy; a carrier drops `powerup-spread` or `powerup-life`. A guaranteed life capsule before the boss, a rolled drop on `boss-phase2`. `drop(kind, x, y)` is callable from tests. Events: `powerup`, `powerup-dropped`.
- **Lives:** start 4; extra at `PLAYER.extraLifeFirst` then every `extraLifeEvery`, cap `maxLives`; all through `Game.gainLife(cappedBonus)` (emits `extra-life`, or `bonus` at the cap).
- **Explosions:** `play("s"|"m"|"l"|"spark", x, y)` and `chain()`. Uses the `explosion-s/m/l` and `hit-spark` animations when they exist; particle bursts are the fallback.
- **Juice:** `Game.hitStop(ms)` freezes physics, tweens and the scene clock (particles and sound keep going), plus shake, flash and score pop-ups (`JUICE`).
- **Audio:** one `GameAudio` per scene. `play(role)` (volume, `gap` rate limit, random `detune` from `AUDIO.sfx`); `music("title"|"waves"|"boss")` cross-fades in the global sound manager, so it survives scene changes; `duckMusic(on)` for pause, cleared by `stopMusic()`. Mute is global, saved and mirrored to `muted`. Game wires sounds to scene events.
- **Pause:** `Game.openPause()` pauses Game and HUD and launches `Pause`; RESUME → `Game.closePause()`; QUIT TO TITLE stops Game and HUD. Scene pause freezes everything, so new systems need no pause code. Also opened on Phaser's `HIDDEN` and `BLUR`. Refused while `gameOverPending` or when Game isn't running. Menu input waits `PAUSE.inputDelay`. For tests: `scene.time.now` keeps advancing while paused, so measure freezes with a timer's elapsed time.
- **Debug (dev only, `DEBUG.enabled` from `import.meta.env.DEV`):** `?wave=N`, the K kill key (`Controls.onDebugKill`, keyboard-only: the one exception to the all-three-devices rule) and `window.__GAME__`. Production ignores all of them, and `e2e/production.spec.js` checks it.

## Input rule

All input goes through `Controls` (one per scene). Never read keys, pointers or pads in scenes or systems; ESLint fails `this.input.keyboard`, `.gamepad`, `.activePointer`, `.on(…)` and the like outside `Controls.js`.

- New actions go in `Controls`, wired for **keyboard, gamepad and touch**.
- Use `controls.confirmLabel()` / `pauseLabel()` for prompts so they match the last device.
- Touches starting in the top band (`CONTROLS.uiBand`, 80 px) are for UI buttons (`addMuteButton`, `addPauseButton`) and never steer or confirm.
- `controls.onMenu`, `onPause` and `release()` serve the pause menu. ↑/↓ only move menu selections. Movement is ← / → only (WASD was tried and dropped after the user tested it).

## Art pipeline

- **Placeholder-first:** `Placeholders.js` draws a texture only if its key isn't loaded. Final art goes into `asset-pack.json` under the **same key**, with no code change. A new key also needs a row in `ASSETS.md` (`npm test` checks the pack, the doc and the files agree).
- **Smooth vs pixel:** Adobe ships, enemies and boss are smooth spritesheets in `public/assets/spritesheets/`. Aseprite art (bullets, FX, power-ups, HUD, logo, background) is exported at ×2/×3 and listed in `PIXEL_KEYS` (`src/config.js`) for NEAREST filtering. Scale pixel art by whole numbers only.
- **Animations:** `Preload` creates a looping animation named after each multi-frame spritesheet key (fps there). Aseprite sheets go through `createFromAseprite`, and each tag is named after its key (except the older `muzzle` and `flame`). `Enemy.playIdle(key)` / `Boss.playIdle(key)` restart the loop after `setTexture`, which stops it on its own. `PowerUps.firstFrame()` starts sprites on frame `"0"` so the sheet's base frame doesn't squash `setDisplaySize`.
- **UI text:** `uiText(scene, x, y, text, { color: UI.x, scale })` (whole-number scales); change it with `setUiText` / `setUiColor`. `registerUiFont` turns `font-score` into a RetroFont; `FONT.chars` in `src/systems/UiText.js` must match `FONT_CHARS` in `../IronSwarm Art/HB-14/_source/hud.mjs` (not in this repo, IS-33). Upper case, digits and `!+-.:?/x` only; other characters are mapped onto that set.
- **Background:** `Starfield` scrolls the three `bg-*` layers as TileSprites at depths -12…-10 (speeds in `LAYERS`, whole-pixel positions) and falls back to code-drawn dots if they're missing.
- **Sources:** the art build scripts live in `../IronSwarm Art/HB-NN/_source/` (`*.mjs` → `build-aseprite.lua` → re-export with `aseprite_export_sheet` and `packFile: public/assets/asset-pack.json`). **Not in this repo (IS-33).** `HB-n` there is the same ticket as `IS-n`.

## Art direction (locked on IS-3, 2026-11-27)

- **World, ships, enemies and boss: concept B "Ironswarm".** Clockwork insect war machines with riveted brass and gunmetal plates, blade wings, glowing furnace cores and red optic eyes. The player ship is an olive gunship. Palette: `COLORS` in `src/config.js`.
- **UI: concept A "Biohive" palette.** HUD, menus, text and panels: void/chitin panels, plate borders, biolume green accent, amber score, pearl text, plasma prompts, flesh for danger. Palette: `UI` in `src/config.js`. Don't use UI colours on gameplay sprites or sprite colours on UI.
- Reference sheets: `../IronSwarm Art/HB-3/hb3_concept_b.png` (sprites) and `hb3_concept_a.png` (UI palette). Not in this repo (IS-33).
