# Proposal: add-dev-tooling

## Why

Vikunja: IS-37. Target version: **0.1.2**.

Iron Swarm runs on Vite and Phaser 4.2.1 now (IS-35), but nothing checks the code. There's no formatter, linter, type-check, unit test runner or CI. A trial type-check of `src/` against Phaser 4.2.1's own types found 88 errors. Most are fields that are set on objects without being declared, but that is exactly the kind of mismatch that hid the `setTintFill` break until a reviewer read Phaser's source. Saddle Shot (SS-2) and Gun Hands (GH-23) have this safety net. IS-38 (Playwright specs in CI), IS-40 (version and changelog tests) and the Greenlight tickets all build on it, so it has to come first. The code is still small (about 3,000 lines), so making it pass now is cheaper than doing it after more features land.

## What Changes

- **Formatting:** Prettier with Saddle Shot's settings (single quotes, width 120, trailing commas), `npm run format` and `npm run format:check`. The first run rewrites nearly every file from tabs and double quotes. It lands as **one reformat commit with no other changes**, and that commit's hash goes into `.git-blame-ignore-revs`, as GH-23 did.
- **Linting:** ESLint 10 flat config copied from Saddle Shot (recommended rules, `_`-prefixed unused args allowed, browser globals for `src/`, node for `tests/`, both for `e2e/`, `scripts/` and root config files, the `__APP_VERSION__` / `__APP_COMMIT__` globals, Prettier last). `npm run lint`.
- **Input rule enforced:** a lint rule fails any file outside `src/systems/Controls.js` that reads the keyboard, pointers or gamepads directly through the scene's input plugin (this is the optional item on the ticket, included). Interactive game objects (the speaker button's own `pointerdown`) stay allowed.
- **Type-check:** a real `jsconfig.json` (`checkJs`, Saddle Shot's compiler options) over `src/` and `tests/`, using Phaser's npm types. `npm run typecheck`. A `src/types/globals.d.ts` declares `window.__GAME__` and the two build-time constants. The 88 current errors are fixed with JSDoc and small code changes, not with blanket `@ts-nocheck` or `@ts-ignore`.
- **Remove** the outdated `types/phaser.d.ts` (its `types/` folder goes too) and the old `jsconfig.json` (`lib/**` exclude). `types/matter.d.ts` was already removed in IS-35.
- **Unit tests:** Vitest with v8 coverage. `npm test` and `npm run coverage` (report only, no threshold). The first tests cover the two pure helpers IS-36 wrote to be testable: the `?wave=N` parser and the safe storage wrapper.
- **One command:** `npm run check` runs the format check, lint, type-check and unit tests in that order and stops at the first failure.
- **CI:** `.github/workflows/ci.yml` from Saddle Shot, running `npm ci` → `npm run check` → `npm run build` on every push and pull request. The e2e steps are added by IS-38.
- **Docs:** README gets a short "Code checks" section listing the scripts. CLAUDE.md's "no automated tests yet" line is corrected.
- **BREAKING (contributors only):** code style changes to single quotes and spaces, and `npm run check` must pass before merging. Gameplay doesn't change.

## Non-goals

- Porting `tools/tests/` to Playwright, `npm run e2e`, or e2e in CI (IS-38). `tools/` is left out of Prettier and ESLint until IS-38 deletes it.
- Version and changelog tests, `ASSETS.md` and its test, and the full README rewrite (IS-40).
- Extracting pure game rules out of the Phaser systems or seeding randomness for unit tests (after release, per the audit).
- Converting to TypeScript, turning on `strict`, or a coverage threshold.
- Pre-commit hooks (husky, lint-staged). `npm run check` runs by hand and in CI.
- Release or deploy workflows (IS-20).
- Any change to gameplay, art, audio or balance. Type fixes must not change behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-setup`: adds requirements for code quality checks (format, lint, type-check), the input-only-through-Controls lint rule, unit tests with a coverage report, the combined `npm run check` command, and CI. The existing install, build, engine pin and port requirements don't change.

## Impact

- **Dependencies (dev only, exact pins matching Saddle Shot):** `eslint` 10.15.0, `@eslint/js` 10.0.1, `eslint-config-prettier` 10.1.8, `globals` 17.14.0, `prettier` 3.10.1, `typescript` 7.0.2, `vitest` 5.1.0, `@vitest/coverage-v8` 5.1.0, `@types/node` 24.19.2. Nothing is added to the shipped bundle.
- **New files:** `.prettierrc.json`, `.prettierignore`, `eslint.config.js`, `src/types/globals.d.ts`, `tests/debug.test.js`, `tests/storage.test.js`, `.github/workflows/ci.yml`, `.git-blame-ignore-revs`.
- **Replaced:** `jsconfig.json`. **Removed:** `types/phaser.d.ts`.
- **Edited:** `package.json` (scripts, devDependencies, 0.1.2), `package-lock.json`, `vite.config.js` (Vitest settings), `README.md`, `CLAUDE.md`, `CHANGELOG.md`, and JSDoc or small fixes across `src/` (mostly `Boss.js`, `DiveController.js`, `Game.js`, `PowerUps.js`). Every `.js`, `.json` and `.md` file outside the ignore list is reformatted in the reformat commit.
- **CI:** the repo is on GitHub (`gilbert-hernandez/iron-swarm`), so the workflow runs from the first push of this branch.
