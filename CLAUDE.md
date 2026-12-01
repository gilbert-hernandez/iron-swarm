# CLAUDE.md

Guidance for Claude Code in this project.

## Overview

Iron Swarm is an original vertical arcade space shooter (Galaga-style mechanics, original clockwork insect-armada theme). It is plain JavaScript ES modules built with Vite (npm). Phaser 4.2.1 is an exact npm dependency, imported with `import Phaser from "phaser"` in each file that uses it. `npm run check` runs Prettier, ESLint, a JSDoc type-check and the Vitest unit tests in `tests/` (CI runs it plus the build); see the README's Code checks. `npm run e2e` runs the Playwright browser tests in `e2e/` (helpers in `e2e/support.js`) against a dev server on 5181 and a production build on 5182; CI runs them after the build. `npm run balance` and `npm run record` drive the game with the autopilot in `scripts/bot.js`. Static files live in `public/` (so `public/assets/` is served as `assets/`, which is the path code and packs use). It started as a copy of `../Basic Template`, with Box2D and the demo Level scene removed.

## Running

`npm install`, then `npm run dev` (http://localhost:5180). `npm run build` writes `dist/`, and `npm run preview` serves it on 5182. Ports 5181/5182 are reserved for the browser tests, and both servers use `strictPort`. The canvas is 720×1280 portrait with `Scale.FIT`.

The Title screen shows the version from `package.json` (`src/util/version.js`), with `-DEV` and the git commit on the dev server.

## Architecture

- `src/main.js`: game config (Arcade physics, `pixelArt: false`), scene registration, inline `Boot` → `Preload` → `Title` → `Game` (+ `HUD` overlay, + `Pause` over both) → `GameOver`.
- `src/config.js`: every tunable constant (sizes, player speed, shot cap, lives, high-score key). Tune here.
- The scenes in `src/scenes/` are **hand-written**, not Scene Editor compiled, so there are no `.scene` files and no user-region rules. If you later make a scene in the Scene Editor, follow the compiled-code rules in `../Basic Template/CLAUDE.md`.
- `src/systems/`: `Controls`, `Player`, `Starfield`, `Placeholders` (runtime canvas textures), `Enemy`, `Formation`, `WaveManager`, `DiveController`, `Boss`, `Explosions` and `PowerUps`.
- **Enemies and waves:**
  - `Enemy` is an Arcade sprite with `type`, `hp`, `slot` and `state` (`entering` → `docked` → `diving` → back to `entering` → `docked`). `points` gives the formation value when docked and the diving value otherwise. `hit()` returns true when the hit kills it; beetles switch to `enemy-beetle-damaged` on the first hit.
  - `Formation` owns the 10×5 slot grid (`FORMATION` in config), with sway and a breathe once every enemy has docked. `slotPos(i)` gives a slot's live position.
  - `WaveManager` reads `waves.json`: `paths` (spline points in game space, or `{ "mirror": name }`) and `waves[].groups` (`type`, `count`, `paths`). Enemies fly their path, home to their slot and dock. When a wave is cleared it emits `wave-cleared` (+500 bonus if no ship was lost), then starts the next wave. After the last wave it emits `boss-start`; when the Queen dies, Game calls `waves.nextLoop()` (`loop + 1`, back to wave 1).
  - Registry keys: `stage` (counts up forever) and `loop`.
  - `DiveController` starts after the `wave-arrived` event (+`DIVES.startDelay`). It picks docked enemies weighted by `ENEMIES[type].weight`, at the wave's `diveRate` up to `maxDivers` (both scaled per loop). It builds a dive spline per type (drone shallow, wasp deep S-curve, beetle slow and straight) and fires aimed `enemy-bullet` shots at `DIVES.shotAt` (pool of 6, sideways aim clamped). Survivors leave through the bottom, re-enter from the top and home back to their slot. Ramming kills both the diver and the ship. Tunables: `DIVES` in config. Events: `enemy-dive` and `enemy-fired` (for SFX in IS-16).
  - `Player.canBeHit` = alive and not invulnerable. Every collision checks it.
  - `Boss` (Hive Queen) is driven by modes: off → entering → fight ⇄ warn → dive (phase 2) → dying. Only `coreZone` takes damage: the furnace mouth between the sawblade mandibles (`BOSS.core`, y +70 from the sprite centre). The two `armourZones` block shots with a spark, leaving the centre column below the mouth open. Any new boss art must keep the mouth at that spot, or `BOSS.core`/`armour` must move with it. Phase 1: sweeping fan + summoned drones (`summoned` flag, destroyed after their dive). Phase 2 (≤50 % HP): `boss-queen-damaged`, faster drift, aimed bursts, telegraphed dive. It has its own bullet pool. Registry: `bossHp`/`bossMax` (HUD bar). Events: `boss-start`, `boss-hit`, `boss-phase2`, `boss-fired`, `boss-summon`, `boss-defeated` (bonus). Tunables: `BOSS` in config.
  - `Explosions`: `play("s"|"m"|"l"|"spark", x, y)` and `chain()`. These are particle bursts for now. IS-10 art takes over automatically when animations named `explosion-s/m/l` or `hit-spark` exist.
  - **Debug (dev only):** in `npm run dev` (`DEBUG.enabled`, from `import.meta.env.DEV`), `?wave=N` in the URL starts at wave N (`?wave=6` goes straight to the Hive Queen; junk values are ignored) and **K** kills the player. Production builds ignore both. Dev builds also expose `window.__GAME__` (the `Phaser.Game`), which the dev e2e specs and `scripts/` use; `e2e/production.spec.js` checks that none of these exist in a production build. The kill key goes through `Controls.onDebugKill` and is keyboard-only, the one exception to the all-three-devices rule.
- **Input:** all input goes through `Controls` (one per scene). Never read keys, pointers or pads directly in scenes or systems. ESLint enforces this: `this.input.keyboard`, `.gamepad`, `.activePointer`, `.on(…)` and the like fail lint outside `Controls.js`.
  - Keyboard: **← / → arrow keys** to move, Space to fire, Space/Enter to confirm, Esc or P to pause. ↑/↓ only move the pause menu selection. WASD was tried and dropped after the user tested it.
  - Touch is hold and drag (also auto-fires). Touches that start in the top UI band (`CONTROLS.uiBand`, 80 px) are ignored for steering and confirm, so UI buttons there (the speaker) don't also steer or start the game.
  - Gamepad: stick or d-pad to move, A/RB/RT to fire, A/Start to confirm. It's enabled with `input.gamepad` in `main.js`.
  - Mute: M, pad Back/Select, or the speaker button (`addMuteButton`) on Title, HUD, Pause and GameOver.
  - Pause (IS-39): Esc or P, pad Start (`controls.onPause`), or the HUD pause button (`addPauseButton` in `Controls.js`, left of the speaker in the UI band). The pause menu navigates with `controls.onMenu` (↑/↓, d-pad or stick; Space/Enter/A pick; pad B resumes). `controls.release()` drops held keys and drags whose up-event was missed, and `controls.pauseLabel()` is the resume prompt for the last device.
  - Use `controls.confirmLabel()` for prompts so they match the last device used.
  - New actions (options, more menus) go in `Controls`, wired up for all three devices.
  - Full mapping: `docs/design.md`.
- **Audio** (`src/systems/Audio.js`, IS-16): one `GameAudio` per scene.
  - `play(role)` plays a one-shot from `AUDIO.sfx`, with volume, a `gap` rate limit and random `detune`.
  - `music("title"|"waves"|"boss")` cross-fades the looping track. Music lives in the global sound manager and survives scene changes.
  - Mute is global, saved in `localStorage` (`ironswarm.muted`) and mirrored to the registry key `muted`.
  - Game wires sounds to scene events: `player-fired`, `enemy-fired`, `enemy-dive`, `wave-start`, `boss-*` and so on.
  - Files are in `public/assets/audio/` (ogg + m4a fallback), all from the user's 8-bit pack; `public/assets/audio/README.md` lists each file's source and trim.
- **Pause (IS-39):** `Game.openPause()` pauses the Game and HUD scenes and launches `Pause` (`src/scenes/Pause.js`); RESUME calls `Game.closePause()`, QUIT TO TITLE stops Game and HUD and starts Title. Scene pause freezes physics, timers, tweens and every system's update, so new systems need no pause code. Game also opens it on Phaser's `HIDDEN` and `BLUR` game events. It's refused while `gameOverPending` (set when the last ship is lost) or when Game isn't running (the Game Over screen pauses it). A hit-stop that ends under the menu is harmless, since nothing steps while the scene is paused. Music ducks with `duckMusic(on)` (`PAUSE.musicDuck`); `stopMusic()` clears it. Menu input waits `PAUSE.inputDelay` (150 ms). Tunables: `PAUSE` in config. Note for tests: `scene.time.now` follows the game loop even while paused, so measure freezes with a timer's elapsed time.
- **Juice** (`JUICE` in config): `Game.hitStop(ms)` freezes physics, tweens and the scene clock (particles and sound keep going) on a beetle crack, player death, boss phase 2 and boss death. It adds camera shake and flash, plus score pop-ups for kills worth ≥100.
- **Extra ships (IS-17):** you start with 4. You get one at `PLAYER.extraLifeFirst`, then every `extraLifeEvery` (both 10k), capped at `maxLives` (6). Everything goes through `Game.gainLife(cappedBonus)`, which emits `extra-life` (or a `bonus` at the cap).
- **Power-ups (**`src/systems/PowerUps.js`**, IS-17; rapid fire and shield removed after the 2026-11-29 playtest):**
  - On `wave-start`, it rolls `POWERUPS.carrierChance[loop]` for 0 or 1 carrier and picks its spawn index. WaveManager emits `enemy-spawned` for each enemy, and PowerUps sets `e.carrier` and attaches an `fx-carrier` halo.
  - Game emits `enemy-killed` in `killEnemy()` before the destroy. A carrier then drops a `powerup-spread` or `powerup-life` capsule (`POWERUPS.drops`).
  - After the last wave, a guaranteed `life` capsule fades in (`preBossLife`). On `boss-phase2`, a rolled capsule drops 90 px below the Queen (`bossBreakDrop`). `drop(kind, x, y)` can also be called from tests.
  - `Player.spread` (0–4) indexes `POWERUPS.spread` volley patterns ([x offset, angle°] per shot). `fire()` caps shots at `PLAYER.maxShots` volleys. `addSpread()` returns false at max, which gives the +1000 MAX POWER bonus. `die()` resets the spread to 0.
  - The level is mirrored to the registry as `pwrSpread` for the HUD icon. Events: `powerup` (kind, label) and `powerup-dropped`.
  - **Art (IS-18, 2026-11-29):** `powerup-spread`, `powerup-life` (20 px, ×2 = 40 px) and `fx-carrier` (48 px, ×2 = 96 px) are 4-frame Aseprite sheets in `public/assets/atlases/`. They're in `pixelKeys` and go through `createFromAseprite`, with each tag named after its key. `PowerUps.firstFrame()` starts sprites on frame `"0"`; without it, the sheet's base frame would squash `setDisplaySize`. `Placeholders.js` still draws stand-ins if the art is missing. Sources: `../IronSwarm Art/HB-18/_source/powerups.mjs` → `build-aseprite.lua` → re-export.
- State shared with the HUD goes through the game registry (`score`, `lives`, `highScore`, `newHigh`, `stage`, `loop`, `bossHp`, `bossMax`, `muted`, `inputDevice`). The high score is in `localStorage` under `ironswarm.highScore`. All storage goes through `src/util/storage.js` (`loadString`, `saveString`, `loadNumber`), which never throws, so the game runs with defaults when storage is blocked.
- Wave data: `public/assets/data/waves.json` (pack key `waves`).

## Art

- **Placeholders:** `Placeholders.js` creates a texture only if its key isn't already loaded. To swap in final art, add it to `public/assets/asset-pack.json` under the **same key** (`player-ship`, `player-bullet`, `enemy-drone`, …). No code changes are needed.
- **Adobe (ships, enemies, boss):** smooth hi-res sprites (player 96 px, enemies 80 px, boss 256 px cells), packed as atlases in `public/assets/atlases/`.
- **Aseprite (bullets, FX, icons, HUD, background):** sources in `../IronSwarm Art/HB-NN/_source/`. Export with `aseprite_export_sheet` into `public/assets/atlases/` with `packFile: public/assets/asset-pack.json`. Add each pixel-art key to `pixelKeys` in `src/scenes/Preload.js` so it gets NEAREST filtering, and scale pixel FX by whole numbers only (×2 or ×3).
- Asset folder conventions match `../Shared Assets/README.md`.
- The art folders under `../IronSwarm Art/` keep the old ticket prefix (`HB-NN`); `HB-n` there is the same ticket as `IS-n`.
- **Final art in the game (2026-11-28, IS-4/6/7):**
  - Ships are horizontal frame strips in `public/assets/spritesheets/`, loaded as `spritesheet` pack entries: `player-ship` (96 px, 2 frames, the brighter variant), `enemy-drone` and `enemy-wasp` (80 px, 4 frames), `enemy-beetle` and `enemy-beetle-damaged` (80 px, 2 frames).
  - `Preload` creates a looping animation named after each multi-frame texture key. `Enemy.playIdle(key)` plays it from a random frame. `hit()` switches beetles to the damaged animation, because `setTexture` alone stops the loop.
  - FX are in `public/assets/atlases/`. `player-bullet` and `enemy-bullet` are images exported at ×2, so their sizes match the placeholders. `fx-muzzle` (tag `muzzle`) and `fx-engine-flame` (tag `flame`) are loaded through `createFromAseprite`. All four are in `pixelKeys`.
  - `Player` owns two flame sprites (nozzles at ±16, +40) and a muzzle flash. `syncFx()` places them on `postupdate`, so they follow the ship after physics, hide when it's dead, and blink with the respawn tween.
  - Sources and build scripts: `../IronSwarm Art/HB-4|6|7/_source/`. Ships come from `HB-7/_source/sprites.mjs`, built from the user's concepts.
- **Hive Queen (IS-12, 2026-11-28):** `boss-queen` and `boss-queen-damaged` are 256 px, 2-frame spritesheets in `public/assets/spritesheets/`, built from the user's Firefly concept by `../IronSwarm Art/HB-12/_source/queen.mjs`. The idle animation is a furnace-mouth pulse at 3 fps; the damaged one adds cracks, a blown-out plate, a broken wing tip, a red-hot mouth rim and venting sparks at 6 fps. `Boss.playIdle(key)` restarts the loop after each `setTexture`.
- **Explosions (IS-10, 2026-11-28):** `explosion-s` (80 px, 8 frames), `explosion-m` (104 px, 10 frames), `explosion-l` (144 px, 12 frames) and `hit-spark` (32 px, 3 frames) are Aseprite sheets in `public/assets/atlases/`, exported at ×2. Each sheet's tag has the same name as its key, so `createFromAseprite` makes the animation names that `Explosions.play()` looks for. They're in `pixelKeys`. The particle bursts in `Explosions.js` are only a fallback now. To change the art, edit and run `../IronSwarm Art/HB-10/_source/explosions.mjs`, then `build-aseprite.lua`, then re-export.
- **HUD art and UI text (IS-14/15, 2026-11-28):**
  - Pixel images in `public/assets/ui/`, all in `pixelKeys`: `font-score`, `hud-life`, `hud-wave-badge`, `hud-boss-frame`, `hud-boss-fill`, `title-logo`.
  - `src/systems/UiText.js`: `registerUiFont` (called in Preload) turns `font-score` into a RetroFont bitmap font. Its `FONT.chars` must match `FONT_CHARS` in `../IronSwarm Art/HB-14/_source/hud.mjs`. Upper case, digits and `!+-.:?/x` only; `uiText()` maps other characters onto that set.
  - Use `uiText(scene, x, y, text, { color: UI.x, scale })` for UI text. It tints the white glyphs and falls back to a plain Text if the font is missing. Use whole-number scales only. Change text with `setUiText` / `setUiColor`.
  - HUD layout:
    - Top band: score (amber, left), HI (centre), speaker.
    - Bottom row: reserve-ship icons (`lives - 1`), left; `STAGE n`, right.
    - Banners: STAGE n on the wave badge; other banners in the font at ×2.
    - Boss bar under the band, with `hud-boss-fill` cropped to HP.
  - Title: the logo, plus an attract loop that swaps the middle panel every 6 s between the high score + controls and the score table (from `ENEMIES` pts and `BOSS.defeatBonus`).
  - GameOver: score vs HI, plus a flashing NEW HIGH SCORE.
  - Art sources: `../IronSwarm Art/HB-14/_source/`.
- **Parallax background (IS-11, 2026-11-29):**
  - Three pixel layers in `public/assets/backgrounds/`, all in `pixelKeys`: `bg-nebula` (opaque, ×2), `bg-stars-far` (×2) and `bg-stars-near` (×3, 720×1296).
  - They use the sprite palette, darkened toward `space`.
  - `Starfield` (used by Title and Game) scrolls them as TileSprites at depths -12…-10. Speeds are in `LAYERS`, and positions snap to whole pixels.
  - If the textures are missing, it falls back to the old code-drawn dots.
  - Sources: `../IronSwarm Art/HB-11/_source/starfield.mjs` (seeded and tileable) → `build-aseprite.lua` → re-export.

## Art direction (locked on IS-3, 2026-11-27)

- **World, ships, enemies and boss: concept B "Ironswarm".** Clockwork insect war machines with riveted brass and gunmetal plates, blade wings, glowing furnace cores and red optic eyes. The player ship is an olive gunship. Palette: `COLORS` in `src/config.js`.
- **UI: concept A "Biohive" palette.** Applies to the HUD, menus, text and panels: void/chitin panels, plate borders, biolume green accent, amber score, pearl text, plasma prompts, flesh for danger. Palette: `UI` in `src/config.js`. Don't use the UI colours on gameplay sprites, and don't use the sprite colours on UI.
- Reference sheets: `../IronSwarm Art/HB-3/hb3_concept_b.png` (sprites) and `hb3_concept_a.png` (UI palette).
