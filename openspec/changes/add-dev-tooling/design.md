# Design: add-dev-tooling

## Context

See proposal.md (Why). Current state:

- `package.json` has only `dev`, `build` and `preview`, with `phaser` 4.2.1 and `vite` 8.3.8. The repo is on GitHub and branches have merged to `master` fast-forward, so commit hashes on a branch survive the merge.
- About 3,000 lines in `src/`, written with tabs, double quotes and a blank line after most opening braces. The first Prettier run will touch nearly every line.
- A trial `tsc` 7.0.2 run (Saddle Shot's options, `strict: false`) over `src/` reported **88 errors**:
  - 71 × TS2339 "property does not exist". Mostly fields added to objects after creation: `Boss.explosions`, `.player` and `.enemies`; `pathT`, `shotsLeft`, `def` and `moveTo` on enemies that a `Group` hands back typed as plain `GameObject`; `offX` and `offY` on `Zone`s; `Enemy.carrier`; `scene.gainLife` and `scene.boss` reached through a plain `Scene`.
  - Arcade collider callbacks typed as `Body | StaticBody | Tile | GameObjectWithBody` and passed where an `Enemy` or `Sprite` is expected (`Game.js:70,72,109`).
  - `__APP_VERSION__`, `__APP_COMMIT__` and `window.__GAME__` aren't declared.
  - `@param {keyof AUDIO.sfx}` in `Audio.js` uses a value as a type.
  - Two quirks in Phaser's type definitions: `RetroFontConfig` declares `"spacing.x"` as a literal key, though the runtime reads a nested object fine, and `add.sprite(x, y)` is declared to need a texture argument.
  - None of these look like a runtime bug. Each one is still checked while fixing it.
- Input reads outside `Controls.js` today: none. `Audio.js:128` listens to `pointerdown` on its own interactive speaker hit area, which is allowed.
- `tools/tests/*.mjs` are Windows-only scripts that IS-38 replaces.

## Goals / Non-Goals

**Goals:**

- Match Saddle Shot's tooling file for file, so moving between the games feels the same and fixes can be copied across.
- Keep the reformat commit pure, so blame stays useful and reviewers can skip it.
- Fix the type errors properly, so the type-check guards against the next engine-API surprise.

**Non-Goals:**

- `strict` mode, or typing every function. Declare what the checker needs and stop.
- Restructuring systems to make them easier to type.

## Decisions

### 1. Copy Saddle Shot's configs, minus its engine-purity rules

`.prettierrc.json`, `.prettierignore`, the `jsconfig.json` compiler options, the Vitest block in `vite.config.js` and `ci.yml` are copied as they are. `eslint.config.js` keeps SS's base: ignores, `js.configs.recommended`, the `_`-prefix unused-vars rule, the per-folder globals, the `__APP_*` globals and `prettier` last. SS's `pureRules` are dropped, because Iron Swarm has no pure core yet. *Alternative:* a fresh config. Rejected, because shared conventions are the whole point of IS-31 to IS-45.

### 2. Ignore lists

Prettier and ESLint both ignore `dist/`, `coverage/`, `test-results/`, `playwright-report/`, `videos/`, `release/`, `openspec/`, `node_modules/` and `package-lock.json`. Two additions to SS's list:

- **`public/`**. It holds Aseprite exports (atlas JSON is written by `aseprite_export_sheet`, as is `asset-pack.json` through `packFile`) and `waves.json`, whose hand-laid spline point arrays would be reflowed. Reformatting generated files means every re-export shows up as a diff.
- **`tools/`**, until IS-38 deletes it. Linting scripts that are about to be deleted is wasted work.

`.claude/` is ignored by Prettier, as in SS. Markdown (README, CLAUDE.md, docs, CHANGELOG) is formatted, as in SS.

### 3. Input-rule lint: `no-restricted-syntax` selectors on the input plugin

For `src/**/*.js` except `src/systems/Controls.js`, ban:

- `MemberExpression[property.name=/^(keyboard|gamepad|activePointer|mousePointer|pointer1|pointer2|addPointer)$/]` when the object is a `.input` member (for example `this.input.keyboard`, `scene.input.gamepad`), and
- calls to `.input.on(…)` and `.input.once(…)`.

The message is "Read input through Controls (see CLAUDE.md, Input)". Listeners on game objects (`hit.on('pointerdown')`) don't go through `.input`, so they stay allowed. `main.js`'s `input: { gamepad: true }` is an object-literal key, not a member read, so it stays allowed too. The apply step checks the selectors against a throwaway violation in a scene and then removes it. *Alternative:* `no-restricted-properties` on `keyboard`. Rejected, because it can't tell `this.input.keyboard` apart from a `config.keyboard` field.

### 4. Commit order: tooling, then pure reformat, then fixes

1. Add configs and dependencies; check that the tools run.
2. Run `npm run format`, then commit **only** that output as `IS-37: Prettier reformat (no code changes)`. The build is run and the game opened before committing, to show nothing changed.
3. Add `.git-blame-ignore-revs` with that commit's full hash in a separate commit (the hash isn't known until step 2 is committed).
4. Fix lint and type errors.

The branch must merge to `master` by **fast-forward or a merge commit, not squash or rebase**, or the hash in `.git-blame-ignore-revs` stops matching. This is how branches already merge here. Running `git config blame.ignoreRevsFile .git-blame-ignore-revs` locally makes plain `git blame` use the file (noted in README).

### 5. How type errors get fixed

In order of preference:

1. **Declare fields** in constructors or classes with JSDoc (`/** @type {Explosions} */ this.explosions = null;`), and type plain-object state with a `@typedef`.
2. **Narrow at the boundary:** cast collider callback arguments and `Group` children once, where they arrive (`/** @type {Enemy} */ (obj)`).
3. **Typed scene access:** where a system reaches into Game (`gainLife`, `boss`), give it a typed `/** @type {import('../scenes/Game.js').default} */` reference instead of the plain `Scene`.
4. **Engine-type quirks** (RetroFont `spacing`, `add.sprite` with no texture): the smallest runtime-identical change, such as passing `undefined` for the texture. If none exists, use a single `// @ts-expect-error <reason>` line. `@ts-expect-error` breaks the check once Phaser fixes its types, which is what we want.

`@ts-ignore` and `@ts-nocheck` are not used. Every behaviour-adjacent fix gets a short manual check in the browser (see tasks).

### 6. First unit tests

`tests/debug.test.js` covers `startWaveFrom`: disabled gives null; `?wave=3` and `?wave=6` give 3 and 6; junk, `0`, `1`, `2.5` and empty give null. `tests/storage.test.js` covers `loadString`, `saveString` and `loadNumber` with a stubbed `globalThis.localStorage`: values round-trip; a missing key falls back; a throwing getter or `setItem` returns null, false or the default without throwing; a corrupt number falls back. Vitest runs in its default `node` environment, so there's no jsdom dependency. This also keeps `npm test` from failing on "no test files".

### 7. CI matches Saddle Shot minus e2e

Node 24, `actions/checkout@v7` and `actions/setup-node@v7` with the npm cache, then `npm ci` → `npm run check` → `npm run build`. The Playwright install, e2e and artifact-upload steps are left out, with a comment that IS-38 adds them.

## Risks / Trade-offs

- **The reformat hides a real change** → the reformat commit contains only Prettier output, and the build is run and the game opened before committing it.
- **A "type fix" changes behaviour** (for example, a cast that hides a real undefined) → prefer declarations over casts, read each site, play through waves, boss and power-ups at the end (`?wave=6` for the Queen).
- **Squash merge breaks `.git-blame-ignore-revs`** → noted in design and README; Gilbert merges by fast-forward.
- **The input-rule selectors are too broad or too narrow** → checked against a deliberate violation and against the current tree (zero false positives expected).
- **Open PRs or branches conflict with the reformat** → none are open; IS-38 onward branches from this.
- **TypeScript 7 (native) behaves differently from 5.x on JSDoc** → it's the version SS already passes with, and the trial run above used it.
