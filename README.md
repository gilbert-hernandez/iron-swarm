# Iron Swarm

An original vertical arcade shooter: a clockwork insect armada of riveted brass war machines flies into formation, peels off and dives at your olive gunship. Clear five waves, break the Hive Queen's furnace core, and the swarm comes back faster. Built with **Phaser 4** and **Vite**, in plain JavaScript (ES modules). Code by Gilbert; art by david.

The game's behaviour is specified in [`openspec/specs/`](openspec/specs/); the one-page design with the numbers is [`docs/design.md`](docs/design.md); the art spec is in [`ASSETS.md`](ASSETS.md).

## Requirements

- Node.js 20 or newer (developed and tested in CI on 24) and npm
- A modern browser with WebGL
- For the browser tests: Playwright's Chromium (`npx playwright install chromium`) and, on Linux, Mesa's Vulkan driver (see [Browser tests and videos](#browser-tests-and-videos-playwright))

## Controls

| Action          | Keyboard                    | Gamepad (standard mapping)                | Touch / mouse                               |
| --------------- | --------------------------- | ----------------------------------------- | ------------------------------------------- |
| Move            | ← / → arrow keys            | Left stick (analog) or d-pad              | Hold and drag: the ship follows your finger |
| Fire            | Space (hold)                | A, RB or RT (hold)                        | Holding fires automatically                 |
| Start / confirm | Space or Enter              | A or Start                                | Tap                                         |
| Mute sound      | M                           | Back / Select                             | Speaker icon (top right)                    |
| Pause / resume  | Esc or P                    | Start                                     | Pause icon (top right, left of the speaker) |
| Pause menu      | ↑ / ↓ select, Space / Enter | D-pad or stick select, A picks, B resumes | Tap RESUME or QUIT TO TITLE                 |

The game also pauses itself when the tab is hidden or the window loses focus. Prompts name the buttons of the device you used last. Touches that start in the top 80 px band (the pause and speaker icons) don't steer or start the game. To try it on a phone, run `npm run dev -- --host` (under WSL2 the port also has to be forwarded from Windows).

## Scripts

```
npm install
npm run dev       # dev server on http://localhost:5180
npm run build     # production build in dist/
npm run preview   # serves dist/ on http://localhost:5182
npm run check     # format check → lint → typecheck → unit tests
npm run e2e       # Playwright browser tests (dev + production build)
npm run balance   # autopilot balance runs (needs npm run dev)
npm run record    # autopilot gameplay video (needs npm run dev)
npm run package   # build + release/iron-swarm-<version>.tar.gz and .sha256 (see Releasing)
npm run release:check    # is this commit ready to tag? (changes nothing)
npm run release:archive  # release:check, then npm run package
```

### Ports

| Port | Used by                                                    |
| ---- | ---------------------------------------------------------- |
| 5180 | `npm run dev`                                              |
| 5181 | the browser tests' own dev server                          |
| 5182 | `npm run preview`, and the browser tests' production build |

Both Vite servers use `strictPort`: they refuse to start if their port is taken rather than moving to another one. Other games use their own ports (Gun Hands 5173, Splat Attack 5174–5176, Saddle Shot 5177–5179).

### Code checks

```
npm run check       # format check → lint → typecheck → unit tests (stops at the first failure)
npm run format      # rewrite files in the project style (Prettier)
npm run lint        # ESLint
npm run typecheck   # tsc over the JSDoc in src/, tests/ and the release scripts, using Phaser's npm types
npm test            # Vitest unit tests in tests/
npm run coverage    # tests plus a coverage table and coverage/index.html (report only)
```

The unit tests include three that guard the docs: `tests/assets.test.js` (ASSETS.md agrees with `asset-pack.json`, the files on disk and `PIXEL_KEYS`), `tests/changelog.test.js` (the newest CHANGELOG version equals `package.json`) and `tests/version.test.js` (the Title version label).

Lint also enforces the input rule: only `src/systems/Controls.js` may read keys, pointers or gamepads from a scene's input plugin.

The one-time Prettier reformat (IS-37) is listed in `.git-blame-ignore-revs`. Run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once so `git blame` skips it. Merge branches by fast-forward or a merge commit, not squash or rebase, or that hash stops matching.

### Continuous integration

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run check`, `npm run build` and `npm run e2e` on every push and pull request. When a run fails, it keeps the Playwright report and the test videos as a download (`playwright-results`) for 14 days.

### Browser tests and videos (Playwright)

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

### Dev shortcuts

Only in `npm run dev`; production builds ignore all of them (`e2e/production.spec.js` checks this).

| Shortcut          | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `?wave=N` in URL  | Start at wave N (`?wave=6` goes straight to the Hive Queen). Junk is ignored |
| **K**             | Destroy the player ship (keyboard only)                                      |
| `window.__GAME__` | The `Phaser.Game`, for the browser tests, the autopilot and the console      |

### Version

The version lives in `package.json` (`version`) and nowhere else. Vite injects it at build time, and the Title screen shows it in a corner: `v0.2.0` in production builds, `v0.2.0-DEV` plus the short commit in `npm run dev`. Versions follow SemVer 0.x: each Dev ticket bumps the patch, and the last ticket of a milestone bumps the minor. Every version has a dated section in [CHANGELOG.md](CHANGELOG.md); `npm test` fails if the two disagree.

### Releasing

Every version tag becomes a GitHub pre-release (while 0.x) carrying the archive Arcade installs: `iron-swarm-<version>.tar.gz`, with the contents of `dist/` at its root, and its `.sha256`. `.github/workflows/release.yml` does it. The rules are in `scripts/release.js`, and the workflow calls them through `scripts/release-ci.js`. Iron Swarm is hosted on Arcade at [arcade.hernandez.solutions/games/iron-swarm](https://arcade.hernandez.solutions/games/iron-swarm). It has no subdomain of its own.

1. On the ticket's branch (`is-<n>-<slug>`), bump `version` in `package.json` and add a `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md` naming the IS ticket.
2. Merge to `master` with `--ff-only`, push, and wait for CI on `master` to pass. The release workflow doesn't rerun the browser tests.
3. Run `npm run release:check`. It lists everything stopping this commit from being tagged, or says it's ready.
4. For a milestone (the minor bump), first create the release by hand with its title, such as `gh release create v0.2.0 --prerelease --title "v0.2.0: M1 MVP" --notes-file <notes>`. The workflow keeps an existing release's title and notes.
5. Push the annotated tag: `git tag -a vX.Y.Z -m "vX.Y.Z: IS-n …"`, then `git push origin vX.Y.Z`.
6. The workflow checks the tag against `package.json` and the CHANGELOG (and stops, changing nothing, if they disagree). It then runs `npm run check`, builds and packages the game, creates the pre-release titled `vX.Y.Z` with the CHANGELOG section as notes if none exists yet, and attaches both files. The notes end with an **Install on Arcade** block.
7. In Arcade (`~/Arcade`), copy that block's `version`, `download_url` and `sha256` into the `iron-swarm` entry of `config/games.php` (portrait: `'aspect_ratio' => '9:16'`). Commit, push, then run `/var/www/arcade/deploy/deploy.sh` on the server as `deploy`. It downloads the archive, checks the hash and installs it in `public/builds/iron-swarm/<version>/`.

Arcade's server downloads the archive without logging in, so the GitHub repository must be public.

**Dry run:** `gh workflow run release.yml --ref <branch>` (or **Run workflow** on the Actions tab) runs the same checks and packaging and keeps the archive as the run's artifact (`gh run download`) without touching any release.

**Local archive:** `npm run package` builds and writes `release/iron-swarm-<version>.tar.gz` and its `.sha256` (git-ignored) on any branch, with the same packaging the workflow uses. `npm run release:archive` does the same after the `release:check` checks (or on the commit its tag points to). Archives are repeatable: the same commit built with the same tools gives the same SHA-256. Verify one with `cd release && sha256sum -c *.sha256`.

**A published archive is never replaced.** If the attached archive's hash differs from a new build's, the run fails and leaves the release alone, so a hash Arcade already pins keeps verifying. Re-running for an existing release is safe: the same archive changes nothing. Fix a bad release with a new patch version. Only for a release Arcade doesn't use yet, delete the archive from the release (`gh release delete-asset vX.Y.Z iron-swarm-X.Y.Z.tar.gz`) and re-run the job.

## Project layout

```
index.html                 page shell
vite.config.js             Vite + Vitest config (ports, version constants)
src/main.js                Phaser.Game config (720×1280 portrait, FIT, Arcade physics), inline Boot, scene list
src/config.js              every tunable: sizes, speeds, waves, dives, boss, power-ups, audio, palettes, PIXEL_KEYS
src/scenes/                Preload → Title → Game (+ HUD overlay, + Pause) → GameOver
src/systems/               Controls (all input), Player, Enemy, Formation, WaveManager, DiveController, Boss,
                           PowerUps, Explosions, Starfield, Audio, UiText, Placeholders
src/rules/                 Phaser-free game rules (waves, lives, power-ups, dives, boss, high score), unit-tested
src/util/                  storage (never throws), rng (the only random source, seedable), version label, debug flags,
                           menu input helpers, arcadeScores.js (Arcade's high-score client, copied unchanged)
public/assets/             art, audio and data, served as assets/ (asset-pack.json lists them all)
public/assets/data/        waves.json: entry paths and wave groups
tests/                     Vitest unit tests (rules, rng, waves.json, storage, assets, release tooling)
e2e/                       Playwright browser tests
scripts/                   autopilot (bot, balance, record), the CHANGELOG parser, release rules and packaging
.github/workflows/         ci.yml (every push) and release.yml (version tags, dry runs)
docs/design.md             game design: rules, controls and numbers
ASSETS.md                  the art spec david's tickets point to
openspec/                  OpenSpec specs and changes
```

Scene flow: **Boot** → **Preload** (loads the asset pack, draws placeholders for missing art) → **Title** (attract loop) → confirm → **Game** with **HUD** on top. **Pause** opens over both. Losing the last ship goes to **GameOver**, which returns to Title.

## Adding art

1. Name and size the file exactly as listed in [ASSETS.md](ASSETS.md) and copy it into its folder under `public/assets/`.
2. Reload the browser. The real image replaces the placeholder under the same key; no code changes.
3. For a **new** key: add it to `public/assets/asset-pack.json` **and** to the table in `ASSETS.md`; for pixel art, also add it to `PIXEL_KEYS` in `src/config.js`. `npm test` fails if the three disagree or a file's size doesn't match its row.

Pixel art is scaled by whole numbers only. The art source files and build scripts (`IronSwarm Art/HB-NN/_source/`) are kept out of the repo as zips attached to IS-33 in Vikunja (`IronSwarm Art.zip` and `IronSwarm Art - HB-12.zip`; unzip both into one `IronSwarm Art/` folder).

## Workflow: OpenSpec ↔ Vikunja

Work is tracked in the Vikunja project **Iron Swarm** (identifier `IS`) at tasks.hernandez.solutions. The prefix was `HB` until 2026-11-29, so `HB-n` in old notes and art folder names is the same ticket as `IS-n`. Each Dev ticket maps to exactly one OpenSpec change and branch (`is-<n>-<slug>`), both named in the ticket, and the change's `proposal.md` links back to it.

1. **Propose:** `/opsx:propose` creates `openspec/changes/<change>/` (proposal, design, specs, tasks).
2. **Approve:** Gilbert reviews the proposal.
3. **Apply:** `/opsx:apply <change>` implements the tasks. Run `openspec validate <change> --strict` before applying.
4. **Archive:** `/opsx:archive <change>` merges the spec deltas into `openspec/specs/`. Validate again, release (above), then close the ticket.

Art tickets don't use OpenSpec: david attaches the files to the ticket and moves it to Review.

## License

The code is under the [MIT License](LICENSE). The artwork in `public/assets/` is not: it is copyright its artist, david, all rights reserved. The audio is from a third-party pack licensed to david (IS-42). See [ART-LICENSE.md](ART-LICENSE.md) for details.
