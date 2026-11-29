# Design: setup-vite-project

## Context

See proposal.md (Why). Current state that shapes the approach:

- `index.html` loads Phaser rc.6 from jsDelivr as a classic script, then `src/main.js` as a module. 18 files under `src/` use the global `Phaser` with no import.
- All art, audio and wave data load at runtime through Phaser's loader by relative URL: Preload loads `assets/asset-pack.json`, and the pack lists every file as `assets/...`. `Placeholders.js` draws a stand-in for any key the pack didn't load. Boot also loads an empty `assets/preload-asset-pack.json`.
- Phaser 4.2.1's `setTintFill()` only logs `console.error` (`phaser/src/gameobjects/components/Tint.js:276`). `clearTint()` already resets `tintMode` to `MULTIPLY`, so only the two `setTintFill` calls need changing (`Enemy.js:60`, `Boss.js:245`).
- The bitmap UI font (`font-score`) has only upper case, digits and ` !+-.:?/x`. `uiText()` upper-cases text and blanks anything else.
- Saddle Shot already has the reference `package.json`, `vite.config.js` and `src/util/version.js`.

## Goals / Non-Goals

**Goals:**
- The same game on Phaser 4.2.1 through Vite, with the runtime asset pipeline unchanged.
- Files and patterns that match Saddle Shot closely, so IS-36/37/38 can copy from it.
- A history that's easy to review: the asset move is its own commit with no content changes.

**Non-Goals:**
- Converting asset loading to ES `import`s, or touching how placeholders work.
- Any code-style change. Prettier comes in IS-37 as one reformat commit; until then new and edited lines keep the file's existing style (tabs, double quotes).

## Decisions

### Assets go to `public/assets/`, not imports
Vite copies `public/` into `dist/` as-is and serves it at the base URL, so `assets/asset-pack.json` and every URL inside it keep working in dev and in `dist/` with `base: './'`. No pack entry or loader call changes, and the "add art under the same key" workflow still works.
*Alternative:* import each file with `?url` so Vite fingerprints it. Rejected: it would replace the pack with code, break the drop-in workflow, and touch every loader call for no gain in a static game.

### Explicit `import Phaser from 'phaser'` in each file
Each of the 18 files imports Phaser itself, as Saddle Shot does. This keeps module dependencies visible and is what ESLint and `tsc` (IS-37) expect.
*Alternative:* set `window.Phaser = Phaser` once in `main.js`. Smaller diff, and it would keep the old `tools/tests` hook alive. Rejected: it keeps a hidden global, and those tests are being replaced in IS-38 anyway, with the `window.__GAME__` hook from IS-36.

### `index.html` stays at the repo root
Vite uses the root `index.html` as its entry. The CDN `<script>` goes; `src/main.js` stays a module script. Boot keeps its `window` `load` listener; it still fires after the module runs.

### Tint fix
`setTintFill(0xffffff)` → `setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)`. The existing delayed `clearTint()` calls restore normal drawing, because 4.2.1's `clearTint()` resets the tint mode as well as the colour. No other tint code changes.

### Version label
- `vite.config.js` defines `__APP_VERSION__` (from `package.json`) and `__APP_COMMIT__` (`git rev-parse --short HEAD`, `''` if that fails), copied from Saddle Shot.
- `src/util/version.js` is Saddle Shot's `versionLabel(version, commit, dev)`, unchanged, so the same unit test can be copied in IS-37/IS-40. Title calls it with `import.meta.env.DEV`.
- It's drawn with `uiText()` (the UI font rule), small (scale 1) in the bottom-right corner in a muted UI colour (`UI.pearl` at reduced alpha). Because the font has no lower case or brackets, the dev label shows as `V0.1.0-DEV  ABC1234`. That's accepted: the format of the string stays the same as Saddle Shot's, only the glyphs differ.
*Alternative:* a plain `Text` object to keep exact characters. Rejected: it breaks the UI-font rule for one label.

### Ports
`server: { port: 5180, strictPort: true }` and `preview: { port: 5182, strictPort: true }` follow Saddle Shot's layout (dev, e2e dev, e2e preview = 5180, 5181, 5182). IS-38 wires 5181/5182 into Playwright.

### Pins and lockfile
`phaser` `4.2.1` and `vite` `8.3.8`, exact, same as Saddle Shot. `package-lock.json` is committed. `build.chunkSizeWarningLimit: 2000` as in Saddle Shot, since Phaser is one large chunk.

### Leftover removal
Delete the Phaser Editor files, `types/matter.d.ts`, the empty preload pack and Boot's `load.pack` call, the empty folders and all `.gitkeep` files. Git doesn't track empty folders, so nothing replaces them. `types/phaser.d.ts` and `jsconfig.json` stay until IS-37 replaces them.

## Risks / Trade-offs

- [Other rc.6 → 4.2.1 API changes besides `setTintFill`, e.g. RetroFont parsing, `createFromAseprite`, TileSprite, Arcade, scene pause] → A headless smoke run (Title → Game → `?wave=6` boss) that fails on any console error or warning, then the manual play-through in the tasks. Fix anything found in this change and list it in the CHANGELOG.
- [`tools/tests` stop working until IS-38] → Say so at the top of `tools/tests/README.md`. The manual play-through covers this gap.
- [`dist/` misses a file the pack loads] → Because the whole `assets/` folder moves into `public/`, everything the pack lists is copied. The build check serves `dist/` and watches for 404s.
- [Old `D:\` checkouts or bookmarks using `http-server`] → README and CLAUDE.md now say `npm run dev`. Only the dev workflow changes; players see no difference.
- [Version label crowds the Title screen at 720×1280] → Bottom-right corner below the start prompt (which sits at `GAME_HEIGHT - 230`); checked in the manual step for both attract panels.

## Migration Plan

1. Commit 1: `git mv assets public/assets` only (renames, no content changes).
2. Commit 2: npm/Vite files, imports, tint fix, version label, leftovers, docs.
3. Commit 3: CHANGELOG and version 0.1.0.
4. After merge: `npm install` once; tag `v0.1.0` (annotated) once Gilbert approves.

Rollback: revert the branch. Nothing outside the repo depends on it except the one-line port note in Saddle Shot's README.
