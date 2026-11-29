# Iron Swarm: dev conventions audit

_2026-11-29. Compares Iron Swarm (`~/MyGames/IronSwarm/IronSwarm`, Vikunja **IS**, project 12; the prefix was HB until 2026-11-29) with Saddle Shot (`~/MyGames/SaddleShot`, **SS**, v0.1.2) and Gun Hands (`~/GunHands`, **GH**, v0.3.0)._

_Two reviewers audited the code independently: reviewer A (the main session) and reviewer B (a separate agent that didn't see A's report). The **Found by** column shows who raised each point. A and B reached the same overall conclusions. Every point B raised that A had missed was checked against the code before it went into this report._

## Summary

Iron Swarm plays well and has detailed architecture notes. As a dev project, though, it follows none of the shared conventions:

- no git
- no npm or Vite project
- no format, lint or type checks
- no unit tests
- no CI
- no OpenSpec
- no version, changelog or release pipeline
- no pause: no pause button and no pause on tab switch, unlike Gun Hands and Splat Attack

The Vikunja prefix also changed from HB to IS on 2026-11-29, and the repo still says `HB` in 80 places (item 2).

Its 9 browser-test scripts (about 133 checks) only run on the other developer's Windows machine.

The codebase is small: about 2,900 lines of JS, in a zip with 141 Windows `*:Zone.Identifier` files. Bringing it in line is a few tickets of work. **Do the setup work before the IS-19 final review and the Greenlight tickets (IS-21 to IS-29).** Moving to Phaser 4.2.1 has at least one confirmed break, so the review should be played on the upgraded build, and the Greenlight work should be the first to go through OpenSpec.

### Points only one reviewer caught (all checked)

| Point                                                                                                                                                                                                                                                                                                           | Found by                      | Check          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------- |
| **The 4.2.1 upgrade breaks hit flashes.** `setTintFill()` is a stub in 4.2.1 that only logs `console.error` (`phaser/src/gameobjects/components/Tint.js:276`). Iron Swarm calls it in `src/systems/Enemy.js:60` and `src/systems/Boss.js:245`. Every test fails as well, because the tests count console errors | B                             | Confirmed      |
| **The test hook stops working under Vite.** The tests grab the game by trapping the global `window.Phaser` setter (`tools/tests/test-waves.mjs:13-18`), and that setter never fires once Phaser is imported as a module                                                                                         | B                             | Confirmed      |
| `localStorage` isn't wrapped in try/catch (`Audio.js:31,44`, `Game.js:24,209`, `Title.js:55`). It throws in sandboxed iframes and some private modes, which matters for itch.io or Arcade embeds                                                                                                                | B                             | Confirmed      |
| CLAUDE.md refers to `../Basic Template`, `../Shared Assets` and `../IronSwarm Art/HB-NN/_source/`, and **none of them exist here**. The art can't be rebuilt, and the font characters in `UiText.js` must match a `hud.mjs` we don't have                                                                       | A (art folder), B (all three) | Confirmed      |
| `CLAUDE.md:7` says "no package.json, bundler or tests", but `tools/tests/` exists                                                                                                                                                                                                                               | B                             | Confirmed      |
| `types/phaser.d.ts` is outdated: it doesn't match rc.6 or 4.2.1 and still declares `setTintFill`. `matter.d.ts` is left over from the Box2D/Matter removal. `jsconfig.json` excludes a `lib/**` folder that doesn't exist                                                                                       | B (A noted matter.d.ts)       | Confirmed      |
| Boot still loads `assets/preload-asset-pack.json`, which is empty. There are also 7 empty asset folders                                                                                                                                                                                                         | B                             | Confirmed      |
| Write retroactive **baseline specs** before Greenlight, since every Greenlight ticket changes behaviour that has no spec                                                                                                                                                                                        | A                             | Recommendation |
| Add lint rules that enforce the "input only through `Controls`" rule, the way SS enforces engine purity                                                                                                                                                                                                         | A                             | Recommendation |

### Where the reviewers differed, and what this report recommends

- **CLAUDE.md.** A said to shrink or delete it to match SS/GH; B said to split it, not delete it. **Recommended: split it.** Move the context into `openspec/config.yaml`, behaviour into specs, and how-to into the README. Keep a short CLAUDE.md with the art and pipeline rules, since that's the most detailed doc any of the three games has.
- **Unit tests.** A put them before release; B put a pure-core extraction after release. **Recommended:** port the browser tests and add CI before IS-19, so behaviour stays protected through the Phaser upgrade. Extract pure rules and add Vitest coverage after release, before the Greenlight dev tickets.
- **Audio licence.** B made it a separate blocking ticket; A left it inside IS-20. **Recommended:** make it a separate ticket. It blocks publishing and it isn't code.

## Side-by-side

| Area                  | Saddle Shot / Gun Hands                                                                                                                                                                                                                                                                                                                                                                  | Iron Swarm                                                                                                                                                                                                                                             | Severity | Found by                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ---------------------------------------------- |
| Version control       | git, GitHub (`gilbert-hernandez/<game>`), a branch per ticket (`gh-30-release-workflow`), commits prefixed `SS-11:`                                                                                                                                                                                                                                                                      | **No git repo.** Came from `IronSwarm.zip`, with 141 Zone.Identifier files and some timestamps skewed into the future                                                                                                                                  | High     | A, B                                           |
| Build                 | `package.json`, Vite 8.3.8, `base: './'`, `dist/`                                                                                                                                                                                                                                                                                                                                        | No `package.json`, served with `npx http-server`                                                                                                                                                                                                       | High     | A, B                                           |
| Phaser                | npm `phaser` **4.2.1**, exact pin, imported                                                                                                                                                                                                                                                                                                                                              | `phaser@v4.0.0-rc.6` from a CDN as a global (`index.html:12`), with about 20 files using `Phaser.*` without an import. **`setTintFill` breaks on 4.2.1**                                                                                               | High     | A, B (break: B)                                |
| Assets under Vite     | Assets served from the build                                                                                                                                                                                                                                                                                                                                                             | `asset-pack.json` and `waves.json` are loaded at runtime by relative URL (`Preload.js:28`, Boot in `main.js`), so they must move to `public/assets/` or `dist/` will be missing them                                                                   | Medium   | A, B                                           |
| Ports                 | Strict and separate: GH 5173, Splat Attack 5174–5176, SS 5177–5179                                                                                                                                                                                                                                                                                                                       | http-server, and the tests hard-code `127.0.0.1:8765`                                                                                                                                                                                                  | Medium   | A, B                                           |
| Format / lint / types | Prettier (single quotes, width 120, trailing commas), ESLint 10, `tsc` JSDoc check, `npm run check`                                                                                                                                                                                                                                                                                      | None. Tabs and double quotes; the first Prettier run rewrites every file. Outdated `.d.ts` files, and `jsconfig.json` has no `checkJs`                                                                                                                 | High     | A, B                                           |
| Unit tests            | Vitest + v8 coverage (SS 30+ files, GH 34)                                                                                                                                                                                                                                                                                                                                               | **None.** Unseeded randomness: `Math.random` in `DiveController.js:92,123`, `PowerUps.js:51,93` and `Starfield.js` (×3), plus `Phaser.Math.Between/Shuffle`. Only `Formation.js` and `config.js` don't depend on Phaser                                | High     | A, B                                           |
| Browser tests         | `@playwright/test`, `e2e/*.spec.js`, `e2e/support.js`, a video per test, dev and **production** projects, waits on state and frames                                                                                                                                                                                                                                                      | 9 `playwright-core` scripts: hard-coded `C:/…/msedge.exe` and `D:\` paths, copied into `%TEMP%` to run, `waitForTimeout` waits, text PASS/FAIL with no exit code, and a `window.Phaser` setter hook that **breaks under Vite**                         | High     | A, B (hook: B)                                 |
| CI                    | `ci.yml`: `npm ci` → check → build → e2e, keeps the report and videos on failure. GH also has `release.yml`                                                                                                                                                                                                                                                                              | None                                                                                                                                                                                                                                                   | High     | A, B                                           |
| OpenSpec              | `config.yaml` context + rules, SS 16 and GH 18 specs, 11 and 21 archived changes, `.claude/commands/opsx` + `.claude/skills/openspec-*`                                                                                                                                                                                                                                                  | **None.** 9 Dev tickets were done with no proposals                                                                                                                                                                                                    | High     | A, B                                           |
| Versioning            | SemVer 0.x from `package.json`, a version label on the title screen, Keep a Changelog naming the tickets, annotated tags, tests that keep the version and changelog in sync                                                                                                                                                                                                              | None                                                                                                                                                                                                                                                   | High     | A, B                                           |
| Release / deploy      | Tarball + sha256 (GH tag-triggered `release.yml`, SS `release:check`/`release:archive`), deployed to `<game>.hernandez.solutions` and listed in Arcade (`config/games.php`)                                                                                                                                                                                                              | IS-20 plans "itch.io or a web host" and says to vendor Phaser if needed                                                                                                                                                                                | Medium   | A, B                                           |
| Debug code            | Dev-only through `import.meta.env.DEV`, with a production test proving it's gone                                                                                                                                                                                                                                                                                                         | `DEBUG.urlStartWave: true` (`config.js:187`), still on although IS-16 said to turn it off. The `?wave=` tests depend on it, so switching it off by hand breaks them                                                                                    | High     | A, B                                           |
| Storage               | —                                                                                                                                                                                                                                                                                                                                                                                        | `localStorage` calls aren't wrapped                                                                                                                                                                                                                    | Medium   | B                                              |
| Pause                 | GH: Esc, an on-screen pause button for touch (GH-25), auto-pause on focus loss (`FLOW.pauseOnBlur`), a `Pause` scene with Resume / Quit to Title and an input delay (spec `game-flow` → "Pause menu"). Splat Attack: Esc, a touch pause button, a `Pause` scene, and opening Pause when the window loses focus **or the page is hidden** (spec `mobile-browser` → "Pause on focus loss") | **No pause at all**: no key, pad button, touch button, or pause on tab switch. `docs/design.md` lists pad Start as "pause, later". The only `scene.pause()` (`Game.js:254`) is for Game Over                                                           | High     | Added after review (user request)              |
| Assets / art sources  | `manifest.js` + placeholders + `ASSETS.md`; a test checks the two agree                                                                                                                                                                                                                                                                                                                  | Same placeholder-by-key idea through `asset-pack.json`, but no `ASSETS.md`. `../IronSwarm Art`, `../Basic Template` and `../Shared Assets` are missing                                                                                                 | Medium   | A, B                                           |
| Licences              | `LICENSE` (MIT) + `ART-LICENSE.md`                                                                                                                                                                                                                                                                                                                                                       | None. The audio pack licence is unconfirmed ("zip only ships a thank-you PDF")                                                                                                                                                                         | Medium   | A, B                                           |
| Docs                  | Long README, `CHANGELOG.md`, `ASSETS.md`, SS `PLAN.md`; **no CLAUDE.md**                                                                                                                                                                                                                                                                                                                 | README is wrong: it lists A/D, Z and a K kill key, and says "Phaser Editor v5". CLAUDE.md is 14 KB and contradicts itself at line 7. The tests README has Windows paths. `docs/design.md` still says "Draft… waiting for approval"                     | Medium   | A, B                                           |
| Leftovers             | —                                                                                                                                                                                                                                                                                                                                                                                        | Phaser Editor files (`phaserjs_editor_scripts_base/`, `Behaviors.components`, `events.txt`, `phasereditor2d.config.json`), `matter.d.ts`, the empty preload pack, 7 empty asset folders, empty `_source/`                                              | Low      | A, B (pack and folders: B)                     |
| Ticket prefix         | Repo references match the Vikunja prefix (`SS-n`, `GH-n`)                                                                                                                                                                                                                                                                                                                                | Vikunja is now **IS**, but comments and docs still say `HB` (80 places in 24 files)                                                                                                                                                                    | Low      | Added after review (prefix renamed 2026-11-29) |
| Vikunja               | Labels for type + milestone (`M1 Core`…). Descriptions have AC, **Version**, **After**, `OpenSpec change:` and the branch                                                                                                                                                                                                                                                                | Type labels only, no milestones, no change names. IS-17's title still lists rapid fire and shield. IS-2 and IS-20 have Windows paths. IS-19 and IS-20 put the owner in the title instead of using an assignee. No tooling or CI tickets (compare SS-2) | Medium   | A, B (owners: B)                               |

## Recommended work, in order

**Tickets created 2026-11-29:** items 1–15 are IS-31 to IS-45 in order (item _n_ = IS-(30+_n_)); IS-30 was a deleted draft. Items 1, 2, 3 and 11 are housekeeping. Everything marked OpenSpec gets a change linked to its ticket and is validated with `openspec validate <change> --strict`.

**Before IS-19 (final review):**

1. **Put Iron Swarm under git** [IS-31] (housekeeping).
   - Delete the Zone.Identifier files.
   - Add a `.gitignore` matching SS.
   - Commit the baseline unchanged.
   - Push to `gilbert-hernandez/iron-swarm` on `master`.
2. **Rename the old `HB-n` references to `IS-n`** [IS-32] (housekeeping, right after item 1, as one commit so the rename is easy to review).
   - On 2026-11-29 the Vikunja prefix changed from **HB** (from the old name Hivebreaker) to **IS**, so the tickets are now IS-1 to IS-29 with the same numbers. The repo still says `HB` in **80 places across 24 files**, all in comments and docs; no code depends on them. That count includes the art folder paths below:
     - `CLAUDE.md` (22), `src/config.js` (14), `docs/design.md` (6)
     - 4 each: `tools/tests/README.md`, `src/systems/Placeholders.js`, `src/scenes/HUD.js`
     - `tools/tests/test-hud.mjs` (3)
     - 2 each: `src/systems/{UiText,Starfield,PowerUps,Player,Boss}.js`, `assets/data/waves.json` (its `_note` field)
     - 1 each: `tools/tests/test-{powerups,controls,bg,audio}.mjs`, `src/systems/{WaveManager,Explosions,Enemy,Audio}.js`, `src/scenes/{Title,Preload}.js`, and `README.md` (an art path only)
   - Rename ticket references only, for example `// HB-17: was 3` → `// IS-17: was 3`. **Keep the art folder paths** (`../IronSwarm Art/HB-NN/…`, `HB-4|6|7`, `hb3_concept_b.png`: about 10 in CLAUDE.md, 1 in README.md), because those are real folder names on david's machine, unless he renames the folders too. A safe pattern is `HB-<digits>` not followed by `/` or `|`, then a manual check of the art paths.
   - Also update the Vikunja project description (it says "locked on HB-3"), and any IS ticket text that mentions `HB-n`.
   - Check: `grep -rnE 'HB-[0-9]+' --exclude-dir=node_modules .` should list only art folder paths.
3. **Recover the missing source folders** [IS-33] from the other developer (housekeeping): `IronSwarm Art` (the build scripts in its HB-4/6/7/10/11/12/14/18 folders), `Basic Template` and `Shared Assets`. Bring the art `_source` into the repo (as GH has `art/` and `assets-src/`), or record that it's gone.
4. **`openspec init` + `config.yaml`** [IS-34] (setup).
   - Run `openspec init --tools claude --no-animation`.
   - In the config **context**: pitch, team, the Vikunja IS rule, an originality guard (Galaga-style mechanics only), the stack, the scenes, the `Controls`-only input rule, the art pipeline and the two palettes.
   - In the config **rules**: link IS-n + version, Non-goals, tasks under 2 h, a manual browser check, a version bump + CHANGELOG at the end.
5. **OpenSpec `setup-vite-project` (0.1.0).** [IS-35]
   - `package.json` with `phaser` pinned to **4.2.1**.
   - `import Phaser` everywhere.
   - Vite with `public/assets/` and `base: './'`.
   - Strict port 5180.
   - A version label on Title (`src/util/version.js` from SS).
   - **The `setTintFill` → `setTint(c).setTintMode(Phaser.TintModes.FILL)` fix.**
   - A full play-through on 4.2.1 checking for other rc.6 changes: RetroFont, `createFromAseprite`, TileSprite, hit-stop pause, Arcade.
   - Delete the leftovers.
6. **OpenSpec `gate-debug-flags`.** [IS-36]
   - `killKey`, `?wave=N` and a `window.__GAME__` hook become **dev-only** through `import.meta.env.DEV`. The hook replaces the `window.Phaser` trap.
   - Wrap `localStorage` in try/catch.
   - Remove "Temporary code to remove" from CLAUDE.md.
7. **OpenSpec `add-dev-tooling`.** [IS-37]
   - Prettier, ESLint, `checkJs`, `npm run check` and CI, with the same exact devDependency pins as SS.
   - Remove `types/*.d.ts`.
   - One reformat commit, listed in `.git-blame-ignore-revs`.
   - Optional lint rule: no direct key, pointer or pad reads outside `Controls`.
8. **OpenSpec `port-browser-tests`.** [IS-38]
   - Rewrite the 9 scripts (about 133 checks) as `@playwright/test` specs.
   - `webServer` on 5181/5182, Chromium + swiftshader, a production project (no `__GAME__`, debug keys inactive).
   - Waits on state and frames instead of timers.
   - Add the specs to CI.
   - `bot.mjs` becomes `scripts/balance.js` (`npm run balance`, as in GH).
9. **OpenSpec `add-pause-menu`** [IS-39] (gameplay feature, to match GH and Splat Attack).
   - **Triggers:** Esc or P on the keyboard, Start on a gamepad, and an on-screen pause button for touch in the HUD top band next to the speaker (that band already ignores touches for steering). The pause action goes in `Controls`, wired for all three devices, per the project's input rule.
   - **Auto-pause:** open Pause when the browser tab is hidden or the window loses focus (Phaser's `HIDDEN` and `BLUR` game events), and stay paused when the player comes back, as in Splat Attack. Release held input on pause, so a drag whose `pointerup` was lost doesn't leave the ship steering and firing on resume.
   - **Pause scene:** PAUSED, RESUME and QUIT TO TITLE, plus the speaker button, in the Biohive UI palette with the bitmap font (`uiText`). Esc, P or Start resumes after a short input delay (GH uses about 150 ms), so one press can't open and close it.
   - **What stops:** the Game scene (physics, timers, tweens, waves, dives, boss) and the HUD's banner tweens. Decide in the proposal whether music pauses or ducks.
   - **Edge cases:** no pausing once Game Over is on its way (the 1 s delay after the last ship is lost). Pausing during a hit-stop must not let its `setTimeout` restart play underneath the overlay.
   - **Docs and tests:** prompts and the Title controls panel show the pause input for the last device used; update the controls table in `docs/design.md`. Add an e2e spec: pause and resume freeze the stage timer, tab hidden opens Pause, the touch button works, Quit returns to Title.
   - Do it after items 5–8, so it's built on Vite and 4.2.1 and gets a real e2e test. It's needed before publishing, because players switch tabs and apps on mobile.
10. **Docs** [IS-40] (part of the changes above, or a small docs change).

- Rewrite the README with the SS/GH sections and the right controls.
- `CHANGELOG.md` with IS-1 to IS-18 backfilled as 0.1.0, plus the version and changelog tests from SS.
- `ASSETS.md`, with a test checking it against `asset-pack.json`.
- `LICENSE` + `ART-LICENSE.md`.
- Split CLAUDE.md as described above and fix line 7 and the broken references.
- Mark `docs/design.md` approved.

11. **Vikunja cleanup** [IS-41] (housekeeping).

- Update the project description: it still says "locked on HB-3" and has `D:\` paths (see item 2).
- Add milestone labels.
- Retitle IS-17.
- Remove the Windows paths.
- Use assignees instead of owners in titles.
- Give each open Dev ticket AC, **Version**, **After** and `OpenSpec change:` + branch.

**Publish:**

12. **Resolve the audio licence** [IS-42], or replace the pack. It blocks IS-20.
13. **OpenSpec `add-release-workflow`** [IS-43], mirroring GH-30: tag → `iron-swarm-<version>.tar.gz` + sha256 → deploy to **ironswarm.hernandez.solutions** → Arcade `games.php` entry. Then rewrite and finish IS-20, with itch.io as an optional extra.

**After release, before the Greenlight dev tickets:**

14. **OpenSpec `document-baseline`.** [IS-44] Capture current behaviour as specs, with no code changes: `controls`, `pause`, `waves`, `dives`, `boss`, `powerups`, `lives`, `audio`, `hud`, `game-feel`, `game-flow`, `background`, `assets`, `project-setup`, `code-quality`, `browser-testing`, `versioning`. The details are already in CLAUDE.md and `docs/design.md`.
15. **OpenSpec `extract-pure-core`.** [IS-45]
    - A seeded, injectable RNG.
    - Phaser-free rule modules with Vitest coverage, the way GH tests `*Rules.js` / `*Config.js`:
      - `waves.json` validation
      - extra-life thresholds and the cap
      - carrier chance and the drop table
      - spread levels and the MAX POWER bonus
      - dive weighting and per-loop scaling
      - the boss phase-2 threshold and HP per loop
      - high-score storage

## What Iron Swarm does well (keep it)

Both reviewers listed these:

- One `Controls` layer for keyboard, touch and gamepad, with device-aware `confirmLabel()` and the UI-band touch guard. Neither SS nor GH has gamepad support.
- Final art drops in under the placeholder key with no code change.
- All tunables in `config.js`, and data-driven `waves.json`.
- HUD state shared through the registry.
- Documented events.
- `assets/audio/README.md` records each sound's source and trim, with ogg + m4a for each.
- `docs/design.md` records playtest decisions (e.g. WASD dropped).
- The `bot.mjs` balance autopilot.
- Reproducible art build scripts, once they're recovered.

## Not verified

- Neither reviewer ran the game on rc.6 or 4.2.1. The `setTintFill` break is confirmed from the 4.2.1 source. Other API differences between rc.6 and 4.2.1 aren't confirmed, because rc.6's source isn't available locally.
- The `tools/tests` suites are documented as passing on 2026-11-29 on the other developer's Windows machine; nobody re-ran them here.
- The missing art and template folders couldn't be reviewed.
- Splat Attack's ports come from its `vite.config.js` and SS's comments. Arcade's own port wasn't checked.
- Whether Iron Swarm was ever deployed, or exists in a git repo elsewhere, is unknown.
- Only a sample of IS ticket descriptions (IS-2, IS-17, IS-20) was read in full.
