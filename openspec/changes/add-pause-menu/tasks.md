# Tasks

## 1. Controls and audio groundwork

- [x] 1.1 Add `PAUSE` to `src/config.js` (`inputDelay` 150, `musicDuck` 0.25, `duckFade` 150, `buttonX`, panel and choice positions; design §8). Verify `npm run typecheck` passes
- [x] 1.2 Add `onPause(cb)`, `onMenu({ up, down, select, back })`, `release()` and `pauseLabel()` to `Controls`, and the exported `addPauseButton(scene, x, y, onPress)` (design §4). Update the header comment's device list. Add Vitest unit tests for `pauseLabel()` per device and for the edge-triggered stick in `onMenu`, using a stub scene. Verify `npm run check` passes and lint still flags direct input reads outside `Controls.js`
- [x] 1.3 Add `duckMusic(on)` to `src/systems/Audio.js`, with the duck factor used by `music()` and reset by `stopMusic()` (design §6). Verify with a unit test of the factor logic, or by checking in `npm run dev` that `duckMusic(true)` through `__GAME__` drops the wave music and `duckMusic(false)` brings it back. Done: the pure parts of 1.2 (`pauseLabel`, the stick edge as `stickStep`) live in `src/util/menuInput.js` so Vitest needn't load Phaser (`tests/menuInput.test.js`). `duckMusic` isn't reachable from `__GAME__` until Game calls it, so its check is the music-volume assertion in `e2e/pause.spec.js` (2.5). A new fade on a sound now replaces any fade still running on it, so the duck can't be overridden by a fade-in in progress
- [x] 1.4 Commit as `IS-39: Pause, menu and release actions in Controls; music duck`

## 2. Pause scene and Game wiring

- [x] 2.1 Add `src/scenes/Pause.js` (dim, panel, PAUSED, RESUME / QUIT TO TITLE with selection, tap zones, `pauseLabel()` prompt, speaker button, 150 ms input delay, `left` guard; design §7) and register it in `src/main.js`. Verify `npm run check` passes
- [x] 2.2 Add `openPause()` / `closePause()` to Game: pause Game and HUD, `controls.release()`, duck music, launch Pause; resume reverses it (design §1). Wire `controls.onPause(() => this.openPause())`. Add the `gameOverPending` guard in `hitPlayer()` and the checks in `openPause()` (design §3). Verify in `npm run dev` that P, Esc and pad Start open Pause and that one press doesn't open and close it (design Risks, first item)
- [x] 2.3 Add the HIDDEN and BLUR listeners in Game, removed on shutdown (design §5). Verify in `npm run dev` that switching tabs mid-wave and coming back shows the menu with nothing moved
- [x] 2.4 Add the pause button to the HUD top band at `PAUSE.buttonX` with `addPauseButton`, calling `Game.openPause()`. Verify in the dev server (mobile emulation) that tapping it pauses without steering the ship or toggling mute
- [x] 2.5 Add `e2e/pause.spec.js` covering the `browser-testing` Pause coverage requirement: Esc, P, pad Start and the touch button open it; clock and enemy positions freeze and resume; hidden tab and a test-sent blur open it and it stays open on return; RESUME and QUIT by tap, keyboard and pad; Esc too early doesn't close it; pause during a death hit-stop stays frozen past `JUICE.hitStop.playerDeath`; no pause after the last ship is lost (design §9). Verify `npm run e2e -- pause` passes 3 times in a row with `--repeat-each=3` and `grep -n waitForTimeout e2e/pause.spec.js` finds nothing. Result: 8 tests, 24/24 with `--repeat-each=3` (3.7 min); no `waitForTimeout`. The checks for 2.2-2.4 (P, Esc, pad Start, one press not bouncing, tab switch, touch button not steering or muting) ran as these tests against the dev server. Mutation check: with `PAUSE.inputDelay` at 0 the early-Esc test fails
- [x] 2.6 Commit as `IS-39: Pause scene, auto-pause and HUD pause button`

## 3. Docs and full suite

- [x] 3.1 Add a PAUSE line to the Title controls panel (`ESC / P   START   pause icon`) and keep the panel inside its slot. Update the controls table in `docs/design.md` (Pause row; ↑/↓ and B used in the pause menu; drop "pause, later"). Update `CLAUDE.md`: Pause in the scene list, the new `Controls` actions and `addPauseButton`, `duckMusic`, and the `gameOverPending` rule. Verify `npm run format:check` passes and the HUD/Title e2e specs still pass. Done: also updated the README's controls line and the "↑/↓ are reserved" line in CLAUDE.md. A screenshot showed the five-line Title panel fits above the prompt; `hud` and `controls` specs 8/8
- [x] 3.2 Run the whole suite: `npm run check && npm run build && npm run e2e`. Fix any existing spec whose taps now land on the pause button's hit area (design Risks, last item). Verify every step exits 0. Result: `check` and `build` pass, and `npm run e2e` passed 47/47 in 6.5 min (39 existing + 8 pause). No existing spec taps the pause button's area, so none needed changes
- [ ] 3.3 Manual browser check in `npm run dev` (http://localhost:5180): pause and resume with Esc, P, pad Start and the touch button (mobile emulation); move the selection with ↑/↓ and the d-pad, choose RESUME and QUIT TO TITLE; switch tabs mid-wave and come back to an open menu; drag the ship, alt-tab, lift the finger, resume and confirm the ship doesn't steer or fire; music ducks and comes back; mute works in the menu; losing the last ship and pressing Esc gives Game Over with no menu; prompts match the last device; no console errors. Record the result here
- [x] 3.4 Commit as `IS-39: Docs for pause`

## 4. Release

- [ ] 4.1 Bump `package.json` to 0.1.4 and add a dated `## [0.1.4]` CHANGELOG section naming IS-39 (**Added:** pause menu with Esc / P / Start / touch button, auto-pause on tab switch or focus loss, music ducking while paused). Verify `npm run check` passes and the Title label reads `v0.1.4-DEV`
