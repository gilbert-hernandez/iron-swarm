# Tasks

## 1. Version and changelog tests

- [x] 1.1 Add `scripts/changelog.js` with `newestChangelogVersion(markdown)` (first dated `## [x.y.z] - YYYY-MM-DD` heading, skipping `[Unreleased]`, `null` if none; design §4) and add the file to `jsconfig.json`'s `include`. Verify `npm run typecheck` and `npm run lint` pass
- [x] 1.2 Add `tests/version.test.js` (Saddle Shot's, verbatim) and `tests/changelog.test.js` (newest dated section equals `package.json`, plus parser cases: Unreleased skipped, no dated section → `null`). Verify `npm test` passes, and that temporarily setting `package.json` to 0.1.9 makes the changelog test fail showing both versions (then revert)
- [x] 1.3 Commit as `IS-40: Version and changelog tests`

## 2. ASSETS.md and its test

- [x] 2.1 Move the pixel-key list from `Preload.create()` to `export const PIXEL_KEYS` in `src/config.js`, unchanged, and import it in Preload (design §3). Verify `npm run check` passes and `npm run e2e -- background hud` passes
- [x] 2.2 Write `ASSETS.md`: intro (placeholder-first, the pack is the list, this file wins over tickets), export conventions (Adobe smooth sheets 96/80/256 px; Aseprite pixel art exported ×2/×3, tag named after the key; horizontal strips, no padding; palettes concept B for sprites, concept A for UI), where files go, delivery steps, one table per ticket group (IS-7 ships, IS-6 bullets/FX, IS-10 explosions, IS-12 boss, IS-14 HUD/title, IS-11 background, IS-18 power-ups) in the row format of design §1 for all 27 texture keys, and an Audio section listing the 19 `sfx-*` / `music-*` keys with a pointer to `public/assets/audio/README.md`. Sizes and frame counts come from the files on disk (checked in the proposal research). Verify `npm run format:check` passes
- [x] 2.3 Add `tests/assets.test.js` doing every check in design §2 (key sets, file path, spritesheet frame size, PNG header size, Aseprite frame count/size/tag, pixel vs `PIXEL_KEYS`, and at least as many parsed rows as texture keys). Verify `npm test` passes, then confirm each failure path once by hand and revert: change `enemy-wasp` to 96×96 in `ASSETS.md` (fails, shows both sizes); delete the `hud-life` row (fails, names the key); mark `bg-nebula` smooth (fails, names the key). Done: all three fail with the key in the message. The ship FX sheets' tags are `muzzle` and `flame`, not their keys (`Player.js` plays those names), so a row can name its tag in the notes; the `assets` spec and design §2 were updated to say so. Export scales in the notes were confirmed from the pixels (each file is an exact ×2/×3 block-up)
- [x] 2.4 Commit as `IS-40: ASSETS.md with a test against the asset pack`

## 3. Licences and README

- [x] 3.1 Add `LICENSE` (MIT, `Copyright (c) 2026 Gilbert Hernandez`, Gun Hands' text) and `ART-LICENSE.md` (MIT covers code only; art in `public/assets/` other than audio is © its artist, david, all rights reserved; runtime placeholders from `Placeholders.js` are MIT; audio is the third-party 8-bit pack, terms in `public/assets/audio/README.md`, confirmation pending in IS-42). Remove the `D:\` path from `public/assets/audio/README.md`, keeping the licence note. Verify `npm run format:check` passes and `grep -rn 'D:\\\\' README.md ASSETS.md ART-LICENSE.md public/assets/audio/README.md` finds nothing
- [x] 3.2 Rewrite `README.md` with the sections Requirements, Controls (table: keyboard, gamepad, touch; move, fire, confirm, pause, pause menu, mute, matching `docs/design.md`), Scripts, Ports, Code checks, Continuous integration, Browser tests and videos, Dev shortcuts (`?wave=N`, K, `window.__GAME__`, dev builds only), Version, Releasing (design §6), Project layout, Adding art (points to `ASSETS.md`; same key, no code change; add to `PIXEL_KEYS` for pixel art), Workflow (OpenSpec ↔ Vikunja IS, branch `is-<n>-<slug>`, validate before apply and archive) and License. Keep all existing Code checks / Browser tests / balance / record text. Drop the `../Basic Template` mention; note the art sources are outside the repo (IS-33). Verify `npm run format:check` passes and every command shown in the README exists in `package.json`
- [x] 3.3 Commit as `IS-40: README, LICENSE and ART-LICENSE`

## 4. CLAUDE.md and design.md

- [x] 4.1 Slim `CLAUDE.md` per design §5: a short overview pointing to README, `ASSETS.md`, `docs/design.md` and `openspec/config.yaml`; keep the condensed architecture notes, art direction and art pipeline rules; drop the how-to and per-asset size lists now in README/ASSETS.md; replace `pixelKeys` with `PIXEL_KEYS`; label the `../IronSwarm Art`, `../Shared Assets` references "not in this repo (IS-33)". Verify every file and path CLAUDE.md names exists (or is labelled IS-33) with a quick grep, and that nothing removed is absent from README, `ASSETS.md` or `docs/design.md`. Done: CLAUDE.md is 97 → about 60 lines; every function, event and registry key it names was grepped in `src/`. The HUD/Title/GameOver layout notes aren't in the README or design.md, so they stay as a Screens bullet until IS-44. The `../Basic Template` and `../Shared Assets` references were dropped (only origin notes); the art source paths are labelled IS-33
- [x] 4.2 In `docs/design.md`, replace the "Draft… waiting for approval" line with "Approved (IS-1). Numbers are tuned in `src/config.js`." Verify `npm run format:check` passes
- [x] 4.3 Commit as `IS-40: Slim CLAUDE.md; design.md approved`

## 5. Integration and release

- [ ] 5.1 Run the full suite: `npm run check && npm run build && npm run e2e`. Verify each step exits 0
- [ ] 5.2 Manual check in `npm run dev` (http://localhost:5180): Title, a wave and `?wave=6` render as before; bullets, explosions, HUD, logo and starfield are crisp (pixel filter) and ships/enemies/Queen smooth; no console errors. Read the README top to bottom on GitHub-style preview and confirm the controls table matches the game. Record the result here
- [ ] 5.3 Bump `package.json` to 0.1.5 and add a dated `## [0.1.5]` CHANGELOG section naming IS-40 (**Added:** README sections, `ASSETS.md` + test, version and changelog tests, `LICENSE`, `ART-LICENSE.md`; **Changed:** CLAUDE.md slimmed, `docs/design.md` approved, pixel keys in config). Verify `npm run check` passes (the new changelog test included) and the Title label reads `v0.1.5-DEV`. Commit as `IS-40: Version 0.1.5 and changelog`
