# Design: port-browser-tests

## Context

See proposal.md (Why). Current state:

- `tools/tests/` has 8 suites with 133 checks (controls 21, waves 27, dives 10, boss 16, audio 20, hud 12, powerups 18, bg 9), plus `bot.mjs`. Each is one long script on one page that runs the game top to bottom, with `page.waitForTimeout` between steps.
- **How they reach the game:**
  - **Game object:** a `window.Phaser` setter that subclasses `Phaser.Game`. Phaser's ESM build (`dist/phaser.esm.js`, which Vite uses) never sets `window.Phaser`, so the hook never fires. Since IS-36, dev builds set `window.__GAME__` instead (`src/main.js:31`). Production builds don't.
  - **God mode:** `window.__god` plus a redefined `player.canBeHit` getter.
  - **Killing the player:** `scene.hitPlayer()` calls, since the scripts were written when K was disabled everywhere.
  - **Fake gamepad:** `navigator.getGamepads` overridden in an init script, driven by `__setBtn`/`__setAxis`.
  - **Touch:** mouse events mapped from game coordinates through the canvas bounding box. Viewport 540×960, so the 720×1280 canvas is shown at ×0.75.
- **Checks that no longer match the game:** test-dives' "Debug K key disabled" and the "no debug key needed" wording. Since IS-36, K works in dev and does nothing in production.
- **Production-only problem:** Saddle Shot's production spec reads drawn text by wrapping `CanvasRenderingContext2D.fillText`. Iron Swarm draws its UI text with a WebGL RetroFont bitmap font (`uiText`), so that trick sees nothing. The Title version label is also drawn at alpha 0.5.
- **Randomness is unseeded** (`Math.random` in `DiveController`, `PowerUps`, `Starfield`). The old scripts get past it by forcing state, for example `powerUps.markCarrier(es[0])` when wave 1 rolled no carrier, and by measuring rates over 1000 simulated `onWaveStart()` calls.
- **Already in place from IS-37:**
  - ESLint has globals for `e2e/` and `scripts/`.
  - `.gitignore` covers `test-results/`, `playwright-report/` and `videos/`.
  - `vite.config.js` reserves 5181/5182 in a comment. `preview` is pinned to 5182 with `strictPort`.
  - `ci.yml` has a comment saying IS-38 adds e2e.

## Goals / Non-Goals

**Goals:**

- Every old check survives as an assertion, so coverage doesn't drop. The 133 checks map onto the spec requirements one to one.
- Tests are independent and fast enough for CI. Each test opens its own page and jumps to the state it needs.
- Match Saddle Shot's layout and config so helpers and fixes copy across.
- Production is tested without adding any hook to the production build.

**Non-Goals:**

- Seeding randomness, or refactoring game code for testability.
- Making `npm run balance` or `npm run record` deterministic. They're tools, not tests.

## Decisions

### 1. Config copied from Saddle Shot, adjusted for portrait

`playwright.config.js` follows SS:

- `testDir: './e2e'` and `outputDir: './test-results'`.
- `forbidOnly` and `retries: 1` on CI.
- Reporters: `list` and `html` (`open: 'never'`).
- `video: { mode: 'on', size: viewport }`, with screenshots and traces kept only on failure.
- Two projects:
  - `dev`: every spec except `production.spec.js`, `baseURL` 5181.
  - `production`: only `production.spec.js`, `baseURL` 5182.
- Two `webServer` entries, both `reuseExistingServer: false`:
  - `npx vite --port 5181 --strictPort`
  - `npm run build && npx vite preview --port 5182 --strictPort`

Differences from SS:

- **Viewport 540×960**, portrait like the game and the old scripts.
- **Launch args** (shared with `scripts/` through `e2e/launch.js`): `--ignore-gpu-blocklist --use-angle=vulkan --enable-features=Vulkan`, so ANGLE renders WebGL with Mesa's llvmpipe Vulkan driver, plus `--autoplay-policy=no-user-gesture-required` (so music starts on Title without a click, as test-audio assumed) and `--mute-audio`. Without Mesa installed, Chromium falls back to its bundled SwiftShader. *Changed during apply:* the plan was SwiftShader (as in SS), but the first CI run timed out at 25 min with about half the tests failing. Pinned to 4 CPUs (like the runner), SwiftShader ran one game at 7.8 fps and two at 4.4. Below about 5 fps Phaser caps each frame's delta, so game time falls behind the clock. llvmpipe ran 22.7 and 11.7 fps.
- **Workers: 2**, with `fullyParallel`, so tests inside one file run in parallel too.
- **Timeouts:** a per-test timeout of 90 s, because a full wave or boss fight at real speed takes tens of seconds under software WebGL. `expect` timeout is 15 s.

*Alternative:* keep `playwright-core` scripts and add exit codes. Rejected, because the audit and the ticket ask for SS/GH parity, and the scripts would still need servers, retries, video and a reporter written by hand.

### 2. `e2e/support.js` helpers

Shared by every spec and by the scripts:

- **`openGame(page, path = '/')`:**
  - Installs the blur filter and the fake gamepad (below) as init scripts.
  - Collects `pageerror` and console `error` messages into a returned `problems` array.
  - Goes to `path`, then waits for Title plus a few frames.
- **`expectNoProblems(problems)`:** called at the end of each test. Allows only known headless-GPU noise (`GPU stall`, `GL Driver`), the same filter as SS.
- **Waiting:** `waitForScene(page, key)`, `waitFrames(page, n)` (on `__GAME__.loop.frame`), and `waitFor(page, fn, arg)` (a thin `waitForFunction` wrapper that evaluates against the Game scene). `waitForTimeout` isn't used anywhere in `e2e/`.
- **`startGame(page)`:** presses Enter on Title and waits for Game and HUD.
- **God mode:** `godMode(page, on)` redefines `player.canBeHit` to return false while a page flag is set (the old `__god` idea under a clear name). `killPlayer(page)` calls `hitPlayer()` with god mode briefly off. Dev specs also test the real K key once (decision 5).
- **`toCanvas(page, gx, gy)`:** maps game coordinates to page pixels through the canvas bounding box.
- **`drag(page, from, to)` and `tap(page, at)`:** real mouse input. Phaser treats the mouse as a pointer, and that's what `Controls` reads for touch.
- **Fake gamepad:** an init script that overrides `navigator.getGamepads` with one standard-mapping pad, off until `padConnect(page)`. `padButton(page, i, down)` and `padAxis(page, i, v)` drive it. Same model as test-controls, which is proven against Phaser's GamepadPlugin.
- **Blur filter:** `ignoreWindowBlur(page)` stops trusted window `blur` events, as in SS. Nothing reacts to blur yet, but IS-39 will.
- **Shortcuts for setting up state:**
  - `clearWave(page)` kills every active enemy through `scene.killEnemy` (so scoring and events still run) to move to the next wave quickly.
  - `?wave=N` (dev) jumps straight to a later wave or the boss.

### 3. Split each script into focused tests

Each old script becomes a `test.describe` with several tests. Each test opens a fresh page and sets up its own state through `?wave=`, `clearWave` and god mode, instead of carrying one page through the whole game. Tests can then run in parallel, a failure names one behaviour, and a retry repeats seconds of play instead of minutes.

| Old script | New spec | Main setup shortcuts |
|---|---|---|
| test-controls | `controls.spec.js` | fake pad, `drag`/`tap`, `killPlayer` to reach Game Over |
| test-waves | `waves.spec.js` | god mode, waves played for real (docking is the thing under test), `?wave=6` for the boss hand-off, `clearWave` to finish the boss |
| test-dives | `dives.spec.js` | god mode except in the ram and shot tests |
| test-boss | `boss.spec.js` | `?wave=6`, boss HP set directly to reach phase 2 or defeat |
| test-audio | `audio.spec.js` | reads `__GAME__.sound`; playback recorded from the sound manager's `play` |
| test-hud | `hud.spec.js` | registry values set directly (score, lives, boss HP) |
| test-powerups | `powerups.spec.js` | `markCarrier`, `drop(kind)`, `addSpread`, simulated `onWaveStart` loop |
| test-bg | `background.spec.js` | frame-based scroll sampling |

Rate checks stay statistical in the page (1000 simulated `onWaveStart()` calls, 400 `rollKind()` calls), with the old 0.33–0.47 band. That band is about 5 standard deviations wide at n = 1000, so it isn't flaky.

### 4. Production spec without a hook: watch audio and pixels

The production build has no `__GAME__` and draws text with a WebGL bitmap font, so the spec watches signals the browser exposes anyway.

- **Hook:** `expect('__GAME__' in window).toBe(false)`.
- **Sound tap:** an init script records which audio files actually play:
  - It wraps `XMLHttpRequest` (Phaser's loader uses XHR) to remember each response `ArrayBuffer`'s URL.
  - It wraps `BaseAudioContext.prototype.decodeAudioData` to map the decoded `AudioBuffer` to that URL.
  - It wraps `AudioBufferSourceNode.prototype.start` to push the buffer's file name to `window.__played`.

  This needs no game code and works the same in both builds.
- **`?wave=6` ignored:** open `/?wave=6`, press Enter, then wait for `music-waves` and `sfx-wave-start` to play. Then wait about 300 page frames and check that `music-boss` and `sfx-boss-warning` never played. Page frames are counted with a `requestAnimationFrame` counter in the init script, because the game's own frame counter isn't reachable.
- **K inactive:** early in wave 1 no enemy can dive yet, because dives start only after `wave-arrived`. Press K, wait about 120 page frames, and check that `sfx-explode-m` (the player-death sound, `Game.js:258`) never played. A control step proves input still works: holding Space plays `sfx-shoot`.
- **Plain version label:** take 5 screenshots of the bottom-right label strip (y 1230–1270 in game space, mapped to the page) a few frames apart. A pixel counts as label only if it's lit in all 5, since the stars scroll and the label doesn't. The width of that static lit run must fit `v<version>` (its glyph count × the font's glyph width × the canvas scale, ±1 glyph). It must also be well short of the dev label `v<version>-DEV  <hash>`, which is about 3× as long. The PNGs are decoded in the page (an `Image` drawn onto a 2D canvas), so no PNG library is needed. A matching dev test reads the label's text through `__GAME__` and measures it the same way, so the pixel method is checked against a known string.

*Alternatives:*

- A production-only test hook. Rejected, because the point is that production has none.
- A `fillText` wrapper as in SS. It doesn't work with RetroFont.
- Searching `dist/` for strings. It proves nothing, because both builds contain the same `versionLabel` code and commit literal.

### 5. Dev K key and debug checks

`dives.spec.js` drops "Debug K key disabled" and adds "K kills the ship in dev" (one life lost, explode sound, respawn). "Enemies can end the game" keeps its meaning without the "no debug key" wording. The `?wave=` parser's edge cases are already unit-tested (IS-37), so e2e only checks `?wave=6` in dev (boss) and in production (ignored).

### 6. Balance and record scripts share one autopilot

- **`scripts/bot.js`:** exports `installAutopilot(page, { god })` and `readSummary(page)`, ported from `bot.mjs`.
  - It steers by setting `controls.pointerX` each `preupdate`, using the same threat and target scoring.
  - It tracks death causes and logs stage and boss timings.
  - It reaches the game through `__GAME__`, so it needs a dev server.
- **`scripts/balance.js`:** as in Gun Hands.
  - Usage: `npm run balance [-- <runs>]`, default 3.
  - Settings: `URL` (default `http://localhost:5180`, the normal `npm run dev`), `MAX_MINUTES` (default 6) and `WAVE` (sets `?wave=`).
  - It checks the server with `fetch` first and exits 1 with "Start `npm run dev` first" if it isn't up.
  - It opens a fresh page per run, prints each summary plus the median, min and max stage and time, and writes `balance/<stamp>-<n>.json`. `balance/` is added to `.gitignore`.
- **`scripts/record.js`:** as in Saddle Shot.
  - Usage: `npm run record [-- out.webm]`. Same server check.
  - It records the page video at 540×960. The route: Title for a few seconds of the attract loop, Enter, then the autopilot with god mode on through the waves and the Hive Queen. It stops when `boss-defeated` fires or after `MAX_MINUTES` (default 4).
  - Then god mode goes off and the remaining ships are lost through `hitPlayer()`, and the video ends on Game Over.
  - The `.webm` goes to `videos/`. If `ffmpeg` is on `PATH` it also writes an `.mp4`, otherwise it prints a note.

The scripts import helpers from `e2e/support.js`, as SS's `record.js` does.

### 7. CI

After `npm run check`, the workflow:

1. Runs `npx playwright install --with-deps chromium` (before the build, as in SS).
1. Installs `mesa-vulkan-drivers` with apt, for the llvmpipe renderer (§1).
2. Builds.
3. Runs `npm run e2e`.
4. On failure or cancellation, uploads `playwright-report/` and `test-results/` with `actions/upload-artifact@v7`, `retention-days: 14`. The e2e step has its own 20-minute timeout, so a hung run fails the step and still uploads, instead of the whole job timing out.

The job's `timeout-minutes` goes from 15 to 25 to leave room for software-WebGL boss fights. The header comment drops "added in IS-38".

### 8. Tooling ignores and removal

`tools/` comes out of `eslint.config.js` ignores and `.prettierignore`. All of `tools/tests/` is deleted in the last port commit, once every spec passes. `e2e/` and `scripts/` are formatted and linted. They aren't added to `jsconfig.json`, matching SS, because the page-side code in `evaluate` callbacks reads untyped game internals.

## Risks / Trade-offs

- **The llvmpipe renderer depends on a system package.** If `mesa-vulkan-drivers` is missing (a contributor's machine, or a runner image change), Chromium quietly falls back to SwiftShader and the long tests may time out. → The smoke test logs and annotates the WebGL renderer, so a fallback is visible in the CI log and the report.
- **Software WebGL is slow on CI:** a full 5-wave run may take over a minute. → Only `waves.spec.js` plays waves for real (docking is what it tests). Everything else jumps with `?wave=` or forces state. Per-test timeout of 90 s, plus one CI retry.
- **The pixel check on the version label is the most fragile test.** → The static-across-5-frames mask removes the stars, the dev twin test calibrates the method, and the tolerance is ±1 glyph against a 3× length gap. If it still flakes, the fallback is to drop that one assertion and rely on the `versionLabel` unit test (IS-37). That would be recorded in tasks.md, not done silently.
- **The sound tap depends on Phaser loading audio through XHR and Web Audio.** → If Phaser 4 switches to `fetch` or HTML5 Audio, the tap finds nothing and the wave-start control assertion fails loudly instead of passing by accident.
- **Mouse input stands in for touch.** It doesn't test multi-touch or the touch-only pointer path. → Same coverage as the old scripts. Real mobile testing stays a manual step until a mobile project is added later.
- **Specs reach into game internals** (`killEnemy`, `markCarrier`, scene fields), so a refactor can break them without a gameplay bug. → Accepted, as in the old scripts and SS. Fixes stay inside `support.js` where possible.
- **Ports:** a developer running `npm run preview` (5182) will see `npm run e2e` fail to start. → That's intended (it's strict), and the README says so.

## Open Questions

- None. (Resolved during apply: `workers: 2` is set from the start, and the renderer moved to llvmpipe, see §1.)
