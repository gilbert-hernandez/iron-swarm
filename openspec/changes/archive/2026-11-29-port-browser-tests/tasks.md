# Tasks

## 1. Runner setup

- [x] 1.1 Install `@playwright/test` 1.65.1 with `npm install -D -E` and add the `e2e` script (`playwright test`). Run `npx playwright install chromium`. Verify `package.json` has no `^`/`~` and `npx playwright --version` prints 1.65.1
- [x] 1.2 Add `playwright.config.js` per design §1 (projects `dev` on 5181 and `production` on 5182, both `reuseExistingServer: false`; viewport 540×960; swiftshader, autoplay and mute args; video on; 90 s test timeout; `forbidOnly` and 1 retry on CI). Verify `npx playwright test --list` loads the config with no errors
- [x] 1.3 Add `e2e/support.js` with `openGame`, `expectNoProblems`, `waitForScene`, `waitFrames`, `waitFor`, `startGame`, `godMode`, `killPlayer`, `toCanvas`, `drag`, `tap`, the fake gamepad (`padConnect`, `padButton`, `padAxis`), `ignoreWindowBlur` and `clearWave` (design §2). Add `e2e/smoke.spec.js`, which opens the game, starts it, clears wave 1 and expects no problems. Verify `npm run e2e -- --project=dev` passes it and leaves a video in `test-results/`
- [x] 1.4 Leave `tools/` in the ESLint and Prettier ignore lists until 5.4 deletes it. Verify `npm run check` passes with `e2e/` and `playwright.config.js` linted and formatted
- [x] 1.5 Commit as `IS-38: Playwright config and e2e helpers`

## 2. Port the gameplay suites

- [x] 2.1 Port test-controls to `e2e/controls.spec.js` (21 checks: keyboard, unbound D/Z, gamepad stick, deadzone, d-pad, A/RT/RB, `lastDevice`, drag steering and auto-fire, Game Over device prompt, pad Start back to Title, gamepad prompt, tap to start). Verify `npm run e2e -- controls` passes and `grep -n waitForTimeout e2e/` finds nothing
- [x] 2.2 Port test-waves to `e2e/waves.spec.js` (27 checks: 5 waves dock with the right mix, stay on screen and breathe; diving-value score on entering enemies; beetle crack and 150; +500 no-miss bonus and no bonus after a death; boss after wave 5; loop 2). Verify it passes and record its run time. Recorded: 7 tests in 3.0 min with 2 workers; the slowest (waves 4 and 5) took about 55 s each under software WebGL at about 8 fps, so the long tests are marked `test.slow()`
- [x] 2.3 Port test-dives to `e2e/dives.spec.js` (design §5: no dives before arrival, the wave 1 diver cap, aimed fire capped at 6, wrap and re-dock, diving drone 100, enemy shot and ram each cost a ship, enemies end the game; "K disabled" replaced by "K kills the ship in dev"). Verify it passes
- [x] 2.4 Port test-boss to `e2e/boss.spec.js` with `?wave=6` (16 checks: arrival and HP 60 with the bar, armour blocks, core −1/+10, tracking hits, phase 1 fans, summons ≤8 and no bursts, phase 2 texture, bursts and dive, a boss shot costs a ship, defeat bonus and cleanup, loop 2 at stage 7 with 75 HP). Verify it passes
- [x] 2.5 Port test-powerups to `e2e/powerups.spec.js` (18 checks, including the statistical carrier rate and drop table from design §3). Verify it passes 3 times in a row with `--repeat-each=3`
- [x] 2.6 Commit as `IS-38: Port controls, waves, dives, boss and power-up suites`

## 3. Port the presentation suites

- [x] 3.1 Port test-audio to `e2e/audio.spec.js` (20 checks: all sounds loaded; title, wave and boss music; mute through the speaker, M and pad Back; HUD band touch doesn't steer; gameplay SFX on their events; extra life every 10k capped at 6; hit-stop; game-over jingle with the music stopped). Verify it passes
- [x] 3.2 Port test-hud to `e2e/hud.spec.js` (12 checks: textures and font, logo and prompt, attract loop both ways, stage badge and label, reserve icons, registry-driven score and lives, ×2 bonus banner, boss bar crop, Game Over NEW HIGH SCORE). Verify it passes
- [x] 3.3 Port test-bg to `e2e/background.spec.js` (9 checks: layers loaded and not the fallback, sizes, depth order, downward scroll, parallax order, whole-pixel snap, Game layers). Verify it passes
- [x] 3.4 Commit as `IS-38: Port audio, HUD and background suites`

## 4. Production spec

- [x] 4.1 Add the sound tap (XHR, `decodeAudioData` and `AudioBufferSourceNode.start` wrappers recording `window.__played`) and a `requestAnimationFrame` page-frame counter to `e2e/support.js` (design §4). Verify, in a dev-project test, that starting a game records `music-waves` and `sfx-wave-start` in `__played`
- [x] 4.2 Add the static-pixel label measure (5 screenshots, decoded in the page) and a dev test that compares the measured width with the label text read through `__GAME__`. Verify it passes with `--repeat-each=5`
- [x] 4.3 Add `e2e/production.spec.js`: no `__GAME__`; `?wave=6` plays wave music and never boss music or warning; K never plays `sfx-explode-m` while Space plays `sfx-shoot`; the label width fits `v<version>`. Verify `npm run e2e -- --project=production` passes. Then temporarily make K work in production (`DEBUG.enabled = true`), confirm the K test fails, and revert. If the label check can't be made stable, remove only that assertion and note it here (design Risks). Done: with `DEBUG.enabled = true` both the K test and the `?wave=6` test failed (explode-m, boss music and alarm recorded), then reverted. The label check was stable (5/5 dev calibration runs, 2/2 production runs), so it stays
- [x] 4.4 Commit as `IS-38: Production build spec`

## 5. Scripts, CI, removal and docs

- [x] 5.1 Port `bot.mjs` to `scripts/bot.js` (`installAutopilot`, `readSummary`) and add `scripts/balance.js` and the `balance` script, with the server check, the `URL`/`MAX_MINUTES`/`WAVE` settings, per-run JSON in `balance/` and a median/min/max summary (design §6). Add `balance/` to `.gitignore` and `.prettierignore`. Verify `npm run balance -- 1` with `npm run dev` running prints a summary and writes one JSON file, and that without the server it exits 1 with the "Start `npm run dev`" message
- [x] 5.2 Add `scripts/record.js` and the `record` script (Title, then the autopilot in god mode through the boss or `MAX_MINUTES`, then Game Over; `.webm` in `videos/` and `.mp4` if ffmpeg is installed). Verify `npm run record` saves a video that plays the whole route, and that it exits 1 without the server
- [x] 5.3 Update `.github/workflows/ci.yml` per design §7 (Playwright install, e2e after the build, upload on failure with 14-day retention, `timeout-minutes: 25`). Push the branch and verify the Actions run goes green, and record the e2e step's duration here. If it's over 10 minutes, set `workers: 2` in the config. Recorded: the first run with SwiftShader hit the 25 min job timeout, so the renderer moved to Mesa llvmpipe (design §1, a decision made with the user). Run 46325124716 then went green: 39/39 in 9.4 min for the e2e step, with `workers: 2` already set
- [x] 5.4 Delete `tools/tests/` and the `tools/` leftovers in the ignore lists. Verify `grep -rn "tools/tests" --exclude-dir=node_modules --exclude-dir=openspec .` finds only CHANGELOG history, and `npm run check` passes. Result: the only hits are the "was tools/tests/…" provenance comments at the top of each spec and `scripts/bot.js`, plus the dated audit in `docs/conventions-audit.md`, all kept on purpose as history
- [x] 5.5 Docs: README gets a "Browser tests" section (`npm run e2e` and the Chromium install, `-- --project=dev|production`, the report and videos, ports 5181/5182 and the clash with `npm run preview`, `balance` and `record`). CLAUDE.md replaces the "being ported" sentence with the e2e command and `e2e/support.js`, and the `window.__GAME__` line notes the specs. Verify `npm run format:check` passes
- [x] 5.6 Commit as `IS-38: Balance and record scripts, e2e in CI, remove tools/tests`

## 6. Integration check and release

- [x] 6.1 On a fresh clone of the branch: `npm ci && npx playwright install chromium && npm run check && npm run build && npm run e2e`. Verify every step exits 0. Then count the assertions ported from each old script against design §3's table, and confirm none of the 133 checks is missing. Result: a fresh clone passed `npm ci`, `check`, `build` and all 39 e2e tests (5.5 min). Each old check maps to an `expect` in its spec, as each spec's header notes; the "Debug K key disabled" check moved to `production.spec.js`
- [x] 6.2 Manual browser check: `npm run dev` (http://localhost:5180) behaves exactly as in 0.1.2 (Title, arrows and Space, drag, gamepad, a wave, `?wave=6` Queen, K kills, mute, Game Over), with no console errors. Open `playwright-report/index.html` with `npx playwright show-report`, then watch one dev video and the production video and confirm they show the game being played, not a blank canvas Result (2026-11-29): the user checked the dev build by hand and watched one dev video and the production video; all good
- [x] 6.3 Bump `package.json` to 0.1.3 and add a dated `## [0.1.3]` CHANGELOG section naming IS-38:
  - **Added:** Playwright e2e specs and the production spec, `npm run e2e`, `balance` and `record`, e2e in CI.
  - **Removed:** `tools/tests/`.

  Verify `npm run check` passes and the Title label reads `v0.1.3-DEV`
