# Iron Swarm

An original vertical arcade shooter (formation flying, dive attacks, waves and a boss) built with Phaser 4 and Vite, based on `../Basic Template`. The enemies are a clockwork insect armada (riveted brass war machines).

- Code: this folder. Art work files: `../IronSwarm Art/HB-NN/`.
- Controls: ← / → to move, Space to fire, Esc or P to pause, or touch: hold and drag (pause icon at the top). Gamepad: stick or d-pad, A / RT to fire, Start to pause.

## Running

```
npm install
npm run dev       # http://localhost:5180
npm run build     # production build in dist/
npm run preview   # serves dist/ on http://localhost:5182
```

Ports: 5180 is the dev server; 5181 (dev) and 5182 (preview) are reserved for the browser tests. Both servers refuse to start if their port is taken.

## Code checks

```
npm run check       # format check → lint → typecheck → unit tests (stops at the first failure)
npm run format      # rewrite files in the project style (Prettier)
npm run lint        # ESLint
npm run typecheck   # tsc over the JSDoc in src/ and tests/, using Phaser's npm types
npm test            # Vitest unit tests in tests/
npm run coverage    # tests plus a coverage table and coverage/index.html (report only)
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run check`, `npm run build` and `npm run e2e` on every push and pull request. When a run fails, it keeps the Playwright report and the test videos as a download (`playwright-results`) for 14 days.

Lint also enforces the input rule: only `src/systems/Controls.js` may read keys, pointers or gamepads from a scene's input plugin.

The one-time Prettier reformat (IS-37) is listed in `.git-blame-ignore-revs`. Run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once so `git blame` skips it. Merge branches by fast-forward or a merge commit, not squash or rebase, or that hash stops matching.

## Browser tests

The game is tested in headless Chromium with Playwright (`e2e/*.spec.js`, helpers in `e2e/support.js`).

```
npx playwright install chromium     # once, after npm install
npm run e2e                         # every spec, dev and production projects
npm run e2e -- --project=dev        # only the dev-build specs (port 5181)
npm run e2e -- --project=production # only the production-build checks (port 5182)
npm run e2e -- waves                # specs whose file name matches
npx playwright show-report          # the HTML report from the last run
```

- `npm run e2e` starts its own servers: `vite` on 5181 and a fresh `npm run build` + `vite preview` on 5182. It never reuses a running server, so it fails to start if either port is taken, for example by `npm run preview` (5182).
- Every test records a video in `test-results/<test>/video.webm`; failures also keep a screenshot and a trace.
- The dev specs reach the game through `window.__GAME__` (dev builds only). The production spec has no hook, so it checks which audio files play and measures the version label from screenshots.
- Tests wait on game state and frames, never on fixed timers. WebGL runs in software through Mesa's llvmpipe Vulkan driver (`e2e/launch.js`; on Ubuntu: `sudo apt install mesa-vulkan-drivers`), at about 10–20 fps with 2 workers. Without Mesa, Chromium falls back to SwiftShader, which is about 3× slower and can make the long tests time out. The smoke test prints which renderer it got.

Two dev tools drive the game with an autopilot (`scripts/bot.js`). Both need `npm run dev` running:

```
npm run balance [-- <runs>]   # full runs (default 3): stage reached, deaths by cause, stage and boss times
npm run record [-- out.webm]  # a gameplay video: Title, the waves to the Hive Queen, Game Over
```

- `balance` saves each run to `balance/<time>-<n>.json`. Settings: `URL` (default `http://localhost:5180`), `MAX_MINUTES` per run (default 6), `WAVE` (start at that wave).
- `record` saves `videos/<time>.webm`, plus an `.mp4` when ffmpeg is installed. It plays in god mode until the Queen is destroyed or `MAX_MINUTES` (default 4), then loses the remaining ships so the video ends on Game Over.
