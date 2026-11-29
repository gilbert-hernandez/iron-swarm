# Tasks

## 1. Dev-only debug switch and test hook

- [x] 1.1 In `src/config.js`, replace `DEBUG = { killKey, urlStartWave }` with `DEBUG = { enabled: import.meta.env?.DEV ?? false, killKey: "K" }` and a comment saying it's on in `npm run dev` and off in builds. Verify: `grep -rn "urlStartWave\|DEBUG.killKey &&\|killKey: false" src` is empty (Game won't run until 2.x; do 1.x and 2.x together before loading the page).
- [x] 1.2 In `src/main.js`, after `new Phaser.Game(...)`, add `if (import.meta.env.DEV) window.__GAME__ = game; // read by browser tests`. Verify: on the dev server, `window.__GAME__.scene.isActive("Title")` is `true` in the console.

## 2. `?wave=N` and the kill key

- [x] 2.1 Add `src/util/debug.js` with `startWaveFrom(search, enabled)` (returns a whole number ≥ 2 or `null`, per design decision 2), with a JSDoc comment listing the accepted values. Verify with a one-off Node check in the scratchpad (not committed): `?wave=6` → 6, `?wave=99` → 99, `?wave=1`, `?wave=0`, `?wave=abc`, `?wave=2.5`, `?wave=`, `""` → `null`, and `enabled=false` with `?wave=6` → `null`.
- [x] 2.2 In `Game.create()`, replace the inline parsing with `startWaveFrom(location.search, DEBUG.enabled)` → `skipTo`. Verify: dev server `?wave=6` → Hive Queen with STAGE 6; `?wave=3` → wave 3 with STAGE 3; `?wave=abc` → wave 1, no console error.
- [x] 2.3 Add `onDebugKill(cb)` to `src/systems/Controls.js`: binds `keydown-${DEBUG.killKey}` only when `DEBUG.enabled`, removed on scene `shutdown`. Replace Game's direct `keydown-K` listener with `this.controls.onDebugKill(() => this.hitPlayer())`. Verify: `grep -n "input.keyboard" src/scenes` is empty; on the dev server K kills the ship, pressing K again during the respawn blink does nothing, and after Game Over → Title → new game K still works exactly once per press (no duplicate listeners).
- [x] 2.4 Update `CLAUDE.md`: the **Debug** line says `?wave=N` and K (kill the player) work only in `npm run dev` (`DEBUG.enabled`), and dev builds expose `window.__GAME__` for tests; note the kill key is the keyboard-only exception to the input rule. Delete the "Temporary code to remove" section. Verify: `grep -n "Temporary code\|urlStartWave" CLAUDE.md` is empty.

## 3. Safe storage

- [x] 3.1 Add `src/util/storage.js` with `loadString`, `saveString` and `loadNumber` (design decision 5: each access in its own try/catch, including the `localStorage` property read; no logging). Verify with a scratchpad Node check: with no `localStorage` global, and with one whose methods throw, all three return their fallbacks without throwing; `loadNumber` returns the fallback for `"abc"` and the number for `"1234"`.
- [x] 3.2 Switch the call sites to it: `Title.makeHighScorePanel`, `Game.create` (high score read), `Game.addScore` (write), `GameAudio` constructor (mute read) and `toggleMute` (write). Update the `Audio.js` header comment if needed. Verify: `grep -rn "localStorage" src` matches only `src/util/storage.js` (and comments); on the dev server a new high score and mute both survive a reload.
- [x] 3.3 Blocked-storage check with a scratchpad Playwright script (not committed) against the dev server: an init script makes `window.localStorage` throw `SecurityError` on access. Load Title, start a game, toggle mute with M, score some points, press K until Game Over. Verify: no `pageerror`, Title shows HIGH SCORE 0, the HUD HI follows the score, and Game Over shows NEW HIGH SCORE. Also set `ironswarm.highScore` to `abc` normally and confirm Title shows 0.

## 4. Production check

- [x] 4.1 `npm run build`, then `npm run preview` (port 5182). Verify: `grep -rl "__GAME__" dist/` is empty; with `?wave=6` the game starts at wave 1; K does nothing during play; `"__GAME__" in window` is `false`; no console errors.
- [x] 4.2 Manual browser check on the dev server (for Gilbert): `?wave=6` goes to the Queen, K kills the ship, mute and the high score survive a reload, and a normal game from wave 1 plays as before. Verify: no console errors and nothing else changed. Result 2026-11-29: Gilbert played it on the dev server; all good.

## 5. Version and changelog

- [x] 5.1 Bump `package.json` to `0.1.1` (`npm version 0.1.1 --no-git-tag-version`, so `package-lock.json` follows) and add a dated `[0.1.1]` section to `CHANGELOG.md` naming IS-36: debug shortcuts dev-only (`?wave=N`, K now through Controls), `window.__GAME__` in dev, storage failures no longer crash the game, invalid `?wave` values ignored. Verify: the Title label reads `V0.1.1-DEV`, and the newest dated CHANGELOG section is `0.1.1`.
- [x] 5.2 Run `openspec validate gate-debug-flags --strict`, commit as `IS-36: ...`, push the branch, and comment on IS-36 with the change name, branch and results. Verify: validation passes and the branch is on GitHub.
