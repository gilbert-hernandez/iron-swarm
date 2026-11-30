# Proposal: port-browser-tests

## Why

Vikunja: IS-38. Target version: **0.1.3**.

Iron Swarm's 133 browser checks are in 9 `playwright-core` scripts in `tools/tests/`, and they only run on one Windows machine. They hard-code `msedge.exe` and `D:\` paths, must be copied into `%TEMP%` to resolve their dependency, and serve the game with `http-server` on 8765. They also wait on fixed timers, print PASS/FAIL text without setting an exit code, and find the game through a `window.Phaser` setter that doesn't fire under Vite. So since IS-35 none of them runs, and CI (IS-37) checks only lint, types, unit tests and the build. Nothing tests the game in a browser. Saddle Shot and Gun Hands run `@playwright/test` specs in CI, with a production project. IS-39 (pause menu) needs a working e2e setup for its own spec, so this has to come first.

## What Changes

- **Playwright test runner:** `@playwright/test` 1.65.1 (exact pin) and a `playwright.config.js` based on Saddle Shot's. It uses headless Chromium with swiftshader WebGL, a portrait 540×960 viewport, a video for every test, and a trace and screenshot on failure. A `dev` project runs against `vite` on strict port **5181** and a `production` project against `vite preview` of a fresh build on **5182**. It never reuses a running server. On CI, `forbidOnly` is set and a failed test is retried once.
- **`npm run e2e`** runs every spec. `test-results/` and `playwright-report/` are already in `.gitignore`.
- **`e2e/support.js`** has the shared helpers:
  - `openGame` collects page and console errors so a test can fail on any.
  - `waitForScene` and `waitFrames` wait on game state.
  - God mode through `window.__GAME__` (dev only) replaces the old `window.__god` override.
  - A fake standard gamepad, plus helpers that map game coordinates to canvas pixels for touch.
  - Ignoring the browser's own window blur, ready for IS-39.
- **Port each suite** to `e2e/<suite>.spec.js`: controls, waves, dives, boss, audio, hud, powerups and background. Each spec keeps the checks its script had, as `expect` assertions. Waits are on game state, events or frames, never on `waitForTimeout`. The checks that only held while K was disabled in every build ("Debug K key disabled", "no debug key needed") move to the production spec, and the dev specs check that K works.
- **`e2e/production.spec.js`:** in the production build, `window.__GAME__` is missing, `?wave=6` starts at wave 1, K doesn't kill the ship, and the Title label is the plain version with no `-DEV` or commit.
- **Balance runs:** `tools/tests/bot.mjs` becomes `scripts/bot.js` (the autopilot) and `scripts/balance.js`, as in Gun Hands. `npm run balance [-- <runs>]` plays full runs against the dev server, prints the stage reached, deaths by cause and boss time, and saves each run's JSON to `balance/`, which is git-ignored.
- **Gameplay recording:** `npm run record [-- out.webm]` (`scripts/record.js`, as in Saddle Shot) drives the bot from Title through a run on the dev server. It saves a `.webm` to `videos/`, plus an `.mp4` when ffmpeg is installed.
- **CI:** `.github/workflows/ci.yml` installs Chromium and runs `npm run e2e` after the build. When a run fails, it uploads the report and the videos and keeps them for 14 days.
- **Removed:** `tools/tests/` (all 9 scripts and their README) and its entries in the ESLint and Prettier ignore lists.
- **Docs:** README gets a "Browser tests" section covering `e2e`, `balance` and `record`. CLAUDE.md drops the "being ported" note and the `tools/tests` reference.

## Non-goals

- New test coverage beyond what the old scripts checked, apart from the production spec and the dev-mode K check. Pause tests come with IS-39.
- Seeding the game's randomness or extracting pure rules for unit tests (after release, per the audit). Specs force the state they need (for example, marking a carrier) instead of relying on a lucky roll.
- Firefox, WebKit or mobile-device projects. Only desktop Chromium is covered.
- Visual snapshot comparisons. Screenshots and videos are kept for people to look at, not diffed.
- Type-checking `e2e/` and `scripts/`. They are linted and formatted, the same as in Saddle Shot.
- Balance tuning. `npm run balance` only reports numbers.
- Any change to gameplay, art, audio or the debug-flag behaviour from IS-36.

## Capabilities

### New Capabilities

- `browser-testing`: browser tests run by `npm run e2e` against this project's own dev and production servers, with a video per test. Covers which game areas they must cover, failing on page and console errors, the production-build checks, and the `balance` and `record` scripts.

### Modified Capabilities

- `project-setup`: the "Continuous integration" requirement adds the browser tests after the build, and keeps the report and videos when a run fails.

## Impact

- **Dependencies (dev only):** `@playwright/test` 1.65.1, pinned exactly. CI also downloads Chromium with `npx playwright install --with-deps chromium`. Nothing is added to the shipped bundle.
- **New files:**
  - `playwright.config.js`
  - `e2e/support.js`
  - 9 specs in `e2e/`: controls, waves, dives, boss, audio, hud, powerups, background and production
  - `scripts/bot.js`, `scripts/balance.js` and `scripts/record.js`
- **Removed:** `tools/tests/` (10 files).
- **Edited:** `package.json` (scripts, devDependency, 0.1.3), `package-lock.json`, `.github/workflows/ci.yml`, `eslint.config.js` and `.prettierignore` (drop `tools/`), `.gitignore` (add `balance/`), `README.md`, `CLAUDE.md`, `CHANGELOG.md`.
- **Ports:** 5181 and 5182 are already reserved for the browser tests (project-setup). With `strictPort`, `npm run e2e` fails if `npm run preview` is already running on 5182. That's intended, so it never tests a stale build.
- **Game code:** no changes expected. Specs reach the game through `window.__GAME__` and the existing scene fields and events. If a spec needs a hook that doesn't exist, design.md records it.
