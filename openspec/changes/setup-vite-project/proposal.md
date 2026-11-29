# Proposal: setup-vite-project

## Why

Vikunja: IS-35. Target version: **0.1.0**.

Iron Swarm loads `phaser@v4.0.0-rc.6` from a CDN as a global and is served with `npx http-server`. It has no `package.json`, no build and no version. Saddle Shot and Gun Hands use npm, Vite 8.3.8 and an exact `phaser` 4.2.1 pin, with the version shown on the title screen. Every later setup ticket (IS-36 debug gating, IS-37 lint/CI, IS-38 Playwright, IS-43 releases) needs this in place first. The IS-19 final review should also be played on the release engine, and 4.2.1 has one confirmed break: `setTintFill()` is now a stub that only logs `console.error`, so the white hit flashes on enemies and the Queen are gone.

## What Changes

- Add `package.json` (`iron-swarm`, private, `"type": "module"`, MIT, version `0.1.0`) with `phaser` pinned to exactly `4.2.1` and `vite` 8.3.8, plus `npm run dev`, `build` and `preview`.
- Add `vite.config.js` based on Saddle Shot's: `base: './'`, `__APP_VERSION__` / `__APP_COMMIT__`, dev server on strict port **5180**, ports 5181/5182 reserved for the e2e servers (IS-38).
- `import Phaser from 'phaser'` in the 18 files that use the `Phaser` global, and drop the CDN `<script>` from `index.html`.
- Move `assets/` to `public/assets/`, so `asset-pack.json`, `waves.json`, art and audio are copied into `dist/` unchanged. Runtime URLs (`assets/...`) stay the same.
- **Fix the hit flashes:** `setTintFill(0xffffff)` becomes `setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)` in `Enemy.js` and `Boss.js`. `clearTint()` already resets the mode in 4.2.1.
- Show a version label on Title (`src/util/version.js` copied from Saddle Shot): `v0.1.0` in production, `v0.1.0-dev (abc1234)` in dev.
- Add `CHANGELOG.md` (Keep a Changelog) with a 0.1.0 section covering IS-1 to IS-18 and this setup.
- Remove leftovers: `phasereditor2d.config.json`, `phaserjs_editor_scripts_base/`, `events.txt`, `src/components/Behaviors.components`, `types/matter.d.ts`, the empty `assets/preload-asset-pack.json` and its load in Boot, the 7 empty asset folders, the empty `_source/`, and every `.gitkeep`.
- Update the "how to run" lines in `README.md` and `CLAUDE.md` to `npm install` / `npm run dev`, and list Iron Swarm's ports in Saddle Shot's README port table.
- **BREAKING (dev only):** `npx http-server .` no longer runs the game, and the `tools/tests` scripts stop working (their `window.Phaser` hook never fires once Phaser is imported). IS-38 replaces them.

## Non-goals

- Prettier, ESLint, type-checking, `npm run check` and CI (IS-37). `types/phaser.d.ts` and `jsconfig.json` stay as they are until then.
- Porting `tools/tests` to Playwright, and the `window.__GAME__` hook (IS-36, IS-38).
- Gating `?wave=N` and the K key behind dev builds, and wrapping `localStorage` (IS-36).
- Vitest, version/changelog agreement tests, `ASSETS.md`, licences and the CLAUDE.md split (IS-37, IS-40).
- Gameplay, balance or art changes. The game should play exactly as it does on rc.6, hit flashes included.
- Release scripts and deployment (IS-43).

## Capabilities

### New Capabilities

- `project-setup`: how Iron Swarm is installed, run and built (npm scripts, pinned Phaser, own ports, assets in `dist/`), and that it runs on Phaser 4.2.1 with no console errors.
- `versioning`: `package.json` as the only version source, the Title version label, and a changelog section for each version.

### Modified Capabilities

None (Iron Swarm has no specs yet).

## Impact

- **New files:** `package.json`, `package-lock.json`, `vite.config.js`, `src/util/version.js`, `CHANGELOG.md`.
- **Moved:** `assets/` → `public/assets/` (about 100 files, no content changes).
- **Edited:** `index.html`, the 18 files under `src/` that use `Phaser`, `src/main.js` (Boot no longer loads the empty pack), `Enemy.js` and `Boss.js` (tint), `Title.js` (version label), `README.md`, `CLAUDE.md`, `.gitignore` if needed.
- **Deleted:** the Phaser Editor leftovers, `types/matter.d.ts`, the empty preload pack, empty folders and `.gitkeep` files.
- **Other repos:** one line in `~/MyGames/SaddleShot/README.md` (its port table). Gun Hands' README has no port table, so it's left alone.
- **Dependencies:** `phaser` 4.2.1, `vite` 8.3.8 (same pins as Saddle Shot).
- **Dev workflow:** `npm install`, then `npm run dev` on http://localhost:5180. `tools/tests` is out of action until IS-38.
