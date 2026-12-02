# Proposal: document-baseline

## Why

Vikunja: IS-44. Target version: **0.2.1** (first ticket of the M2 Baseline milestone, so it bumps the patch).

Every Greenlight ticket (IS-21 to IS-29) will change gameplay that has no spec yet. Only the pause menu and the project tooling have specs today (`pause`, `assets`, `project-setup`, `browser-testing`, `dev-tools`, `saved-data`, `versioning`, `release`). Saddle Shot and Gun Hands have 16 and 18 capability specs. This change writes down the game as it plays today as SHALL requirements with WHEN/THEN scenarios, so that later changes can be written as deltas against it.

The details are in CLAUDE.md and `docs/design.md`, but the specs follow the **code and the e2e tests**, not the docs. Where they disagree, the spec describes the code and the docs are corrected (see design.md, decision 3).

## What Changes

- New capability specs for the game's current behaviour: `controls`, `waves`, `dives`, `boss`, `powerups`, `lives`, `audio`, `hud`, `game-feel`, `game-flow`, `background`.
- The existing `assets` spec gains the placeholder-first loading and art animation requirements (ADDED; its current requirements are unchanged).
- `pause` already covers its behaviour and isn't touched. The audit's `project-setup`, `code-quality`, `browser-testing` and `versioning` items are already covered by the specs earlier changes created (`code-quality` lives in `project-setup`).
- `docs/design.md` is corrected where it disagrees with the game (sway, breathe, the Queen's core hit size, wave 1's entry paths, group sizes), and so is the `JUICE` comment about pop-ups.
- CLAUDE.md's architecture notes are trimmed: rules and numbers that now live in specs are replaced by a pointer to `openspec/specs/`, and the code-structure notes (events, registry keys, method names) stay.
- The README's opening points to `openspec/specs/` as the behaviour contract.
- Version 0.2.1 with its CHANGELOG section.

## Non-goals

- Any code, data or tuning change. If a spec reveals behaviour that looks wrong, it is listed in design.md (Open questions) for a later ticket, not fixed here.
- Specs for features that don't exist yet (difficulty settings, new enemies, menus, Arcade high scores).
- New tests. The scenarios are checked against the existing e2e specs; tests for untested rules come with IS-45 (`extract-pure-core`).
- Changing the `pause`, `project-setup`, `browser-testing`, `dev-tools`, `saved-data`, `versioning` or `release` specs.

## Capabilities

### New Capabilities

- `controls`: moving and firing on keyboard, gamepad and touch; confirm and mute inputs; the top UI band; device-matched prompts.
- `waves`: the five-wave loop, entry paths and groups, the formation grid, sway and breathe, docking, the no-miss bonus, loop scaling of entry speed.
- `dives`: when and how enemies leave the formation, per-type dive paths, aimed enemy shots, wrap and re-dock, ramming, per-loop scaling.
- `boss`: the Hive Queen's entry, hit zones, HP per loop, phase 1 and phase 2 attacks, the dive, defeat and the next loop.
- `powerups`: carriers, capsules, the drop table, spread levels and volleys, MAX POWER, the guaranteed pre-boss 1UP and the hull-break drop.
- `lives`: starting ships, the shot cap and hitbox, losing a ship, respawn and invulnerability, extra ships, the cap, Game Over.
- `audio`: sound effects for game events, the three music tracks and their cross-fades, rate limits, mute.
- `hud`: the top band, reserve ships, stage label, spread icon, centre banners, the boss bar, the bitmap font.
- `game-feel`: hit-stop, screen shake, flashes, hit flashes, score pop-ups, explosions.
- `game-flow`: Boot → Preload → Title → Game → Game Over, the Title attract loop and version label, the Game Over screen, scoring and the high score.
- `background`: the three-layer parallax starfield and its fallback.

### Modified Capabilities

- `assets`: ADDED requirements for placeholder textures drawn for missing keys, and the idle and effect animations made from the art.

## Impact

- New: `openspec/changes/document-baseline/` (merged into `openspec/specs/` on archive: 11 new spec folders and two new requirements in `assets`).
- Changed: `docs/design.md`, `CLAUDE.md`, `README.md` (points to the specs), `src/config.js` (comment only), `package.json` (0.2.1), `CHANGELOG.md`.
- No behaviour, data, test or asset changes. The only source edit is one misleading comment in `src/config.js` (`JUICE.popupMinPoints`). `npm run check` and `npm run e2e` must still pass unchanged.
