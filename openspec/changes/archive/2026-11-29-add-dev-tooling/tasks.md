# Tasks

## 1. Tooling setup

- [x] 1.1 Add the devDependencies at Saddle Shot's exact pins (`eslint` 10.15.0, `@eslint/js` 10.0.1, `eslint-config-prettier` 10.1.8, `globals` 17.14.0, `prettier` 3.10.1, `typescript` 7.0.2, `vitest` 5.1.0, `@vitest/coverage-v8` 5.1.0, `@types/node` 24.19.2) with `npm install -D -E`; verify `package.json` shows no `^`/`~` and `npm ci` succeeds
- [x] 1.2 Add the scripts `format`, `format:check`, `lint`, `typecheck`, `test`, `coverage` and `check` (format:check → lint → typecheck → test, chained with `&&`), as in Saddle Shot; verify `npm run` lists them
- [x] 1.3 Add `.prettierrc.json` (copied from SS) and `.prettierignore` (SS's list plus `public/` and `tools/`, design §2); verify `npx prettier --check src/main.js` runs and reports the file as unformatted
- [x] 1.4 Add `eslint.config.js` (SS base without `pureRules`, ignores including `public/` and `tools/`, design §1–2); verify `npm run lint` runs and reports only real findings, with no config errors
- [x] 1.5 Replace `jsconfig.json` with SS's (`checkJs`, `types: ["vite/client", "node"]`, include `src/**/*.js`, `src/types/*.d.ts`, `tests/**/*.js`), add `src/types/globals.d.ts` (`window.__GAME__`, `__APP_VERSION__`, `__APP_COMMIT__`), and delete `types/phaser.d.ts` and the `types/` folder; verify `npm run typecheck` runs and the three `globals` errors are gone from its output
- [x] 1.6 Add SS's Vitest `test` block to `vite.config.js` (`include: ['tests/**/*.test.js']`, v8 coverage over all of `src/`, text + html reporters); verify `npm run dev` and `npm run build` still work
- [x] 1.7 Commit the setup as `IS-37: Add Prettier, ESLint, type-check and Vitest config` (checks not passing yet is expected at this point)

## 2. One-time reformat

- [x] 2.1 Run `npm run format`; verify `git diff --stat` touches only `.js`, `.json` and `.md` files outside the ignore list, and `npm run format:check` passes
- [x] 2.2 Run `npm run build` and open the dev server: Title loads with no console errors and a game starts. Commit only the Prettier output as `IS-37: Prettier reformat (no code changes)`
- [x] 2.3 Add `.git-blame-ignore-revs` with a `# Prettier reformat (IS-37)` comment and the full hash from 2.2, and commit it; verify `git blame --ignore-revs-file .git-blame-ignore-revs src/systems/Boss.js` shows pre-reformat commits on reformatted lines

## 3. Lint clean, plus the input rule

- [x] 3.1 Fix every `npm run lint` finding in `src/`, `tests/` and the root config files by changing the code (unused vars removed or `_`-prefixed, and so on), with no `eslint-disable`; verify `npm run lint` exits 0
- [x] 3.2 Add the input-only-through-Controls rule for `src/**/*.js` except `src/systems/Controls.js` (design §3); verify that a temporary `this.input.keyboard.addKey('P')` in `src/scenes/Title.js` fails lint with the Controls message, that a temporary `this.input.on('pointerdown', …)` fails too, that `Audio.js`'s button listener and `main.js`'s `input: { gamepad: true }` pass, then remove the temporary lines and confirm `npm run lint` exits 0

## 4. Type-check clean

- [x] 4.1 Fix the `Game.js`, `Controls.js`, `Title.js`, `HUD.js` and `main.js` errors: narrow collider callback arguments, declare scene fields, type `Controls`' object fields (design §5); verify those files drop out of `npm run typecheck` output
- [x] 4.2 Fix the `Boss.js` errors: declare `explosions`, `player`, `enemies` and `dives`, and type the zones' `offX`/`offY` with a typedef or a small helper; verify `Boss.js` drops out of the type-check output
- [x] 4.3 Fix the `DiveController.js`, `PowerUps.js`, `Player.js` and `Enemy.js` errors: cast `Group` children to `Enemy`/`Sprite` where they're fetched, declare `carrier`, use the typed Game reference for `gainLife`/`boss`, and use the right body type for `setAllowGravity`/`reset`/`enable`; verify those files drop out
- [x] 4.4 Fix `Audio.js` (`keyof typeof AUDIO.sfx`, `String(role)`), `UiText.js` (RetroFont `spacing`) and `Explosions.js` (`add.sprite` texture argument) per design §5; verify `npm run typecheck` exits 0 and `grep -rn "@ts-ignore\|@ts-nocheck" src` finds nothing

## 5. Unit tests

- [x] 5.1 Add `tests/debug.test.js` for `startWaveFrom` (design §6); verify `npm test` passes it
- [x] 5.2 Add `tests/storage.test.js` for `loadString`, `saveString` and `loadNumber` with a stubbed and a throwing `localStorage` (design §6); verify `npm test` passes, and `npm run coverage` prints a table covering all of `src/`, writes `coverage/index.html`, and `git status` doesn't show `coverage/`

## 6. CI and docs

- [x] 6.1 Add `.github/workflows/ci.yml` from SS without the Playwright/e2e/upload steps, plus a comment that IS-38 adds them (design §7); verify the YAML parses (`npx --yes yaml-lint` or equivalent) and, after pushing the branch, the GitHub Actions run goes green
- [x] 6.2 README: add a "Code checks" section (the scripts, what `check` runs, `git config blame.ignoreRevsFile .git-blame-ignore-revs`, merge by fast-forward). CLAUDE.md: replace "There are no automated tests yet" with the check/test scripts and the input lint rule. Verify both render and `npm run format:check` still passes

## 7. Integration check and release

- [x] 7.1 On a fresh clone of the branch: `npm ci && npm run check && npm run build`; verify every step exits 0
- [x] 7.2 Manual browser check on `npm run dev` (http://localhost:5180), which must match the 0.1.1 behaviour: Title shows `v0.1.2-DEV`; arrows/Space, touch drag and gamepad move and fire; beetles flash white and crack; dives and enemy shots work; a carrier drops a capsule and spread and 1UP apply; `?wave=6` gives the Hive Queen with mouth hits, armour sparks, phase 2 and a drop; K kills the ship; mute (M and speaker) works; Game Over shows score vs HI. No console errors. Then `npm run build && npm run preview` (5182) starts at wave 1 with `?wave=6`
- [x] 7.3 Bump `package.json` to 0.1.2 and add a dated `## [0.1.2]` CHANGELOG section naming IS-37 (Added: format/lint/type-check/test/check scripts, the input lint rule, CI; Changed: code style; Removed: `types/phaser.d.ts`); verify `npm run check` still passes and the Title label reads `v0.1.2-DEV`
