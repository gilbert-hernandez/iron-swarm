# Proposal: add-project-docs

## Why

Vikunja: IS-40. Target version: **0.1.5**.

Iron Swarm's docs don't match the house layout that Saddle Shot and Gun Hands use. The README covers scripts and tests but has no Requirements, controls table, Dev shortcuts, Version, Releasing, Project layout, Adding art, Workflow or License sections, and its intro still points to `../Basic Template` and `../IronSwarm Art/`, which aren't in the repo (IS-33). The art spec exists only as notes spread through a 97-line CLAUDE.md. Nothing stops `ASSETS.md`-style notes from drifting away from `asset-pack.json`, and nothing fails when `package.json` is bumped without a CHANGELOG section. There's no licence file, although `package.json` says MIT. `docs/design.md` still says "Draft… waiting for approval" though IS-1 is done. IS-43 (release) needs the changelog check and the README's Releasing section, so this has to land first.

## What Changes

- **README rewrite** with the SS/GH sections: Requirements, Controls (a table for keyboard, gamepad and touch, including pause and mute), Scripts, Ports, Code checks, Continuous integration, Browser tests and videos, Dev shortcuts (`?wave=N`, K, `window.__GAME__`), Version, Releasing (the manual flow used so far: bump, CHANGELOG, green CI, fast-forward master, annotated tag; IS-43 will add the workflow), Project layout, Adding art, Workflow (OpenSpec ↔ Vikunja IS) and License. The existing Code checks, Browser tests and dev-tool text is kept and moved under those headings.
- **`ASSETS.md`**: the art spec for david. Export conventions (Adobe smooth sheets vs Aseprite pixel art, horizontal strips with no padding, ×2/×3 export, tag named after the key), where files go, delivery steps, and one table row per texture key in `asset-pack.json` with its ticket, file, frame size, frame count, filter (smooth/pixel) and notes. Audio is listed by key with a pointer to `public/assets/audio/README.md`.
- **`tests/assets.test.js`**: fails when `ASSETS.md` and `asset-pack.json` disagree (a key in one but not the other, a different file path or frame size), when a PNG's real size isn't frame size × frames, when an Aseprite sheet's frame count or tag doesn't match, or when the pixel/smooth column disagrees with the pixel-key list.
- **The pixel-key list moves** from `Preload.create()` to `PIXEL_KEYS` in `src/config.js` so the test can read it without Phaser. Preload uses it unchanged; no behaviour change.
- **`tests/version.test.js`** (the `versionLabel` formats and the injected `__APP_VERSION__` / `__APP_COMMIT__`) and **`tests/changelog.test.js`** (the newest dated CHANGELOG section equals `package.json`), as in Saddle Shot. The parser is a pure `newestChangelogVersion()` in `scripts/changelog.js`, which IS-43's release script can import.
- **`LICENSE`** (MIT, © 2026 Gilbert Hernandez, code only) and **`ART-LICENSE.md`** (the artwork is © its artist, david, all rights reserved; runtime placeholders are MIT; the audio is a third-party pack whose terms IS-42 confirms).
- **CLAUDE.md split.** How-to (running, ports, checks, controls, debug, adding art) moves to the README; the art spec to `ASSETS.md`; project context is already in `openspec/config.yaml`. CLAUDE.md keeps the art direction, the art pipeline rules and the architecture notes that code changes depend on (systems, events, registry keys, the Controls rule), with a pointer to the README and `ASSETS.md`. The missing `../IronSwarm Art`, `../Basic Template` and `../Shared Assets` references are marked as not in the repo, pending IS-33. The architecture notes are trimmed further when IS-44 turns them into specs.
- **`docs/design.md`**: replace the Draft line with "Approved (IS-1)". The old `tools/tests/README.md` is already gone (IS-38), so nothing else to update there.
- **README intro and `public/assets/audio/README.md`**: drop the `D:\` path from the audio README (the licence note stays for IS-42).

## Non-goals

- Turning behaviour into specs (`waves`, `boss`, `hud` and the rest). That's IS-44.
- Recovering the art source folders or rebuilding any art (IS-33), or confirming the audio licence (IS-42).
- The release workflow, `npm run package` or Arcade listing (IS-43).
- A runtime asset manifest module like Gun Hands' `manifest.js`. `asset-pack.json` stays the single list; the test checks the doc against it.
- Gameplay, art or audio changes. The only code edit is moving the pixel-key list into config.

## Capabilities

### New Capabilities

- `assets`: the artist-facing asset spec (`ASSETS.md`) and the unit test that keeps it, `asset-pack.json`, the delivered files and the pixel-key list in agreement.

### Modified Capabilities

- `versioning`: adds that a unit test fails when the newest CHANGELOG section and `package.json` disagree, and that the version-label formats are unit-tested.

## Impact

- **New files:** `ASSETS.md`, `LICENSE`, `ART-LICENSE.md`, `tests/assets.test.js`, `tests/version.test.js`, `tests/changelog.test.js`, `scripts/changelog.js`.
- **Edited:** `README.md`, `CLAUDE.md`, `docs/design.md`, `public/assets/audio/README.md`, `src/config.js` (`PIXEL_KEYS`), `src/scenes/Preload.js` (reads it), `CHANGELOG.md`, `package.json` (0.1.5).
- **Dependencies:** none. PNG sizes are read from the file header with `node:fs`.
- **Tests:** three new Vitest files run in `npm run check` and CI. The e2e suite should be unaffected; it's run once to confirm the Preload edit.
