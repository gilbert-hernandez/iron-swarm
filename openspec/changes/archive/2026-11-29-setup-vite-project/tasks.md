# Tasks

## 1. Move assets into `public/`

- [x] 1.1 `git mv assets public/assets` and commit it on its own as `IS-35: Move assets to public/assets for Vite`. Verify: `git show --stat HEAD` lists only renames (100% similarity), no content changes.
- [x] 1.2 Add `*:Zone.Identifier` to `.gitignore` (requested by Gilbert 2026-11-29), so Windows download markers copied in later are never committed. Verify: `touch 'x:Zone.Identifier' && git status --short` doesn't list it.

## 2. npm + Vite scaffold

- [x] 2.1 Add `package.json` (`iron-swarm`, `private`, `"type": "module"`, MIT, version `0.1.0`, description) with scripts `dev`, `build`, `preview`, dependency `phaser` `4.2.1` and devDependency `vite` `8.3.8`, both exact. Run `npm install` and commit `package-lock.json`. Verify: `npm ls phaser vite` shows 4.2.1 and 8.3.8.
- [x] 2.2 Add `vite.config.js` from Saddle Shot: `base: './'`, `__APP_VERSION__` / `__APP_COMMIT__` defines, `server` on 5180 and `preview` on 5182 (both `strictPort`), `chunkSizeWarningLimit: 2000`, and a comment naming 5181/5182 as the e2e ports and the other games' ports. Verify: with something listening on 5180, `npm run dev` exits with a port error.
- [x] 2.3 Remove the CDN `<script>` from `index.html` and add `import Phaser from "phaser";` to the 18 files that use `Phaser` (`grep -rlE '\bPhaser\.' src`). Verify: `npm run dev` reaches Title with no console errors, and `grep -rL 'from "phaser"' $(grep -rlE '\bPhaser\.' src)` prints nothing.

## 3. Phaser 4.2.1 fixes

- [x] 3.1 Replace `setTintFill(0xffffff)` with `setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)` in `src/systems/Enemy.js` and `src/systems/Boss.js`. Verify: `grep -rn setTintFill src` is empty; in the browser a Beetle's first hit and a hit on the Queen's mouth flash white and then return to normal colours, with no console error.
- [x] 3.2 Headless smoke run with a scratch Playwright script (in the session scratchpad, not the repo) against the dev server: load Title, start a game, wait for wave 1 to dock, then load `?wave=6` and wait for the Queen fight. Fail on any console error or warning. Fix any other rc.6 → 4.2.1 break it finds in this change and note each fix for the CHANGELOG. Verify: the script reports zero console errors or warnings. Result 2026-11-29: no other breaks found. SwiftShader `GL Driver Message` warnings from screenshots are filtered out.

## 4. Version label

- [x] 4.1 Copy `src/util/version.js` (`versionLabel`) from Saddle Shot unchanged. In `Title.js`, draw `versionLabel(__APP_VERSION__, __APP_COMMIT__, import.meta.env.DEV)` with `uiText()` at scale 1 in the bottom-right corner, `UI.pearl` at reduced alpha. Verify: the dev server shows `V0.1.0-DEV  <COMMIT>` in the corner, and it doesn't overlap the logo, either attract panel or the start prompt.

## 5. Remove leftovers

- [x] 5.1 Delete `phasereditor2d.config.json`, `phaserjs_editor_scripts_base/`, `events.txt`, `src/components/` (`Behaviors.components`), `types/matter.d.ts`, `_source/`, `public/assets/preload-asset-pack.json`, every `.gitkeep`, and the now-empty asset folders. Remove Boot's `preload()` that loaded the empty pack. Verify: `find . -path ./node_modules -prune -o -path ./.git -prune -o \( -name .gitkeep -o -type d -empty \) -print` is empty, and the game still reaches Title with no 404s in the network log. Note: `openspec/specs/.gitkeep` and `openspec/changes/archive/.gitkeep` are kept, since OpenSpec needs those folders; the check excludes `openspec/`.

## 6. Docs

- [x] 6.1 Update the run instructions in `README.md` and the "Running" section of `CLAUDE.md`: `npm install`, `npm run dev` (http://localhost:5180), `npm run build` / `npm run preview`; ports 5180 dev, 5181/5182 reserved for e2e. Update CLAUDE.md's Overview so it no longer says Phaser loads from a CDN or that there's no `package.json`, and change `assets/` paths to `public/assets/` where CLAUDE.md names files. Verify: `grep -nE 'http-server|cdn.jsdelivr|rc\.6' README.md CLAUDE.md` is empty.
- [x] 6.2 Add a note at the top of `tools/tests/README.md` that these scripts don't run on the Vite build and are being replaced by Playwright specs in IS-38. Verify: the note is the first paragraph.
- [x] 6.3 In `~/MyGames/SaddleShot/README.md`, extend the "Gun Hands uses 5173 and Splat Attack 5174–5176" line with "Iron Swarm 5180–5182", and commit it there as `IS-35: Note Iron Swarm's ports`. Verify: `git -C ~/MyGames/SaddleShot log -1 --stat` shows only README.md.

## 7. Production build and manual check

- [x] 7.1 `npm run build`, then `npm run preview` (port 5182). Verify: the game loads from `dist/` with no 404s or console errors, the version label reads `V0.1.0`, and `dist/assets/asset-pack.json` and `dist/assets/data/waves.json` exist.
- [x] 7.2 Manual browser check on the dev server (for Gilbert): play waves 1–5, the Hive Queen and into loop 2 with the console open. Check the bitmap UI text, enemy and FX animations, parallax background, hit flashes, hit-stop on a Beetle crack, the boss health bar crop, a power-up drop and pickup, mute, and Game Over → Title. Verify: no console errors, and everything looks the same as on rc.6. Result 2026-11-29: Gilbert played it in the browser; everything looks the same as before.

## 8. Version and changelog

- [x] 8.1 Add `CHANGELOG.md` (Keep a Changelog, SemVer note) with a dated `0.1.0` section: the MVP (IS-1 to IS-18, one line per ticket from its Vikunja title), IS-31/32/34 housekeeping, and this change (npm + Vite, Phaser 4.2.1, hit-flash fix and any fixes from 3.2, version label, `public/assets/`, removed leftovers). Confirm `package.json` is `0.1.0`. Verify: the newest dated section is `0.1.0` and matches `package.json`.
- [x] 8.2 Run `openspec validate setup-vite-project --strict`, commit as `IS-35: ...`, push the branch, and comment on IS-35 with the change name, branch and results. Verify: validation passes and the branch is on GitHub.
