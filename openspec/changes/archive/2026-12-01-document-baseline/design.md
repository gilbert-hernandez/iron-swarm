# Design: document-baseline

## Context

See proposal.md (Why). The behaviour is spread over `src/` (scenes and systems, numbers in `src/config.js`), `public/assets/data/waves.json`, the 14 e2e spec files, CLAUDE.md's architecture notes and `docs/design.md`. Eight capability specs exist; only `pause` and `assets` describe gameplay, and `pause` is complete.

The specs in this change were written from a read of every scene and system and checked against the e2e tests, not copied from the docs. That turned up six places where `docs/design.md` disagrees with the game (decision 3).

## Goals / Non-Goals

**Goals:**

- One spec per player-facing capability, precise enough that a Greenlight change (new enemies, difficulty, menus) can be written as ADDED/MODIFIED deltas against it.
- Every requirement matches what the game does today.
- Docs that agree with the specs and the code.

**Non-Goals:**

- Changing behaviour, even where it looks unintended (see Open questions).
- New tests (IS-45 adds unit tests for the rules these specs describe).

## Decisions

### 1. Capability split

Follow the audit's list, so the specs line up with the e2e files and the systems:

| Capability   | Covers                                                                     | Main sources                                 |
| ------------ | -------------------------------------------------------------------------- | -------------------------------------------- |
| `controls`   | move, fire, confirm, mute, UI band, device prompts, the one-input-layer rule | `Controls.js`, `Player.update`, `controls.spec.js` |
| `waves`      | the loop, wave mix, entry paths, formation, sway/breathe, points, beetles, no-miss | `WaveManager.js`, `Formation.js`, `Enemy.js`, `waves.json`, `waves.spec.js` |
| `dives`      | dive timing, rate, picks, paths, shots, wrap, ramming, loop scaling         | `DiveController.js`, `dives.spec.js`         |
| `boss`       | Hive Queen entry, hit zones, HP, phases, dive, defeat                       | `Boss.js`, `Game.setupEvents`, `boss.spec.js` |
| `powerups`   | carriers, capsules, spread, MAX POWER, 1UP, pre-boss and hull-break drops   | `PowerUps.js`, `powerups.spec.js`            |
| `lives`      | ships, shot cap, hitbox, death, respawn, extra ships, Game Over trigger     | `Player.js`, `Game.hitPlayer/gainLife/addScore` |
| `audio`      | SFX per event, music tracks, limits, mute display                          | `Audio.js`, `Game.setupEvents`, `audio.spec.js` |
| `hud`        | top band, bottom row, banners, boss bar, bitmap font, fallbacks             | `HUD.js`, `UiText.js`, `hud.spec.js`          |
| `game-feel`  | hit-stop, shake, flash, hit flashes, explosions, pop-ups                    | `Game.hitStop/popup`, `Explosions.js`        |
| `game-flow`  | scene flow, Title and attract loop, version label, Game Over, score         | `main.js`, `Title.js`, `GameOver.js`, `Preload.js` |
| `background` | parallax layers and fallback                                               | `Starfield.js`, `background.spec.js`          |
| `assets` (+) | placeholder textures, art animations                                        | `Placeholders.js`, `Preload.js`              |

- The player ship lives in `lives` (shots, hitbox, death) and `controls` (movement, firing input) rather than a separate `player` spec, as the audit listed.
- Title and Game Over screens are in `game-flow`, not `hud`: `hud` is the in-game overlay only.
- `code-quality` from the audit is already in `project-setup` (requirements "Code quality checks", "Input read only through Controls"); `project-setup`, `browser-testing` and `versioning` came from earlier changes. None is touched.
- Where one capability depends on another (1UP → `lives`, mute persistence → `saved-data`, version format → `versioning`), the requirement names the other capability instead of repeating it.

### 2. Numbers go in the specs

Requirements state the numbers the player can observe (4 ships, 10,000 per extra ship, 60 HP, 1.8 s fans) rather than "the configured value". That makes every scenario checkable, and it matches the `pause` spec. The cost is that a tuning change now needs a spec delta as well as a `config.js` edit. That's intended: Greenlight tuning should be visible in a change. Internal numbers that don't change what the player sees (pool sizes other than the visible shot caps, tween eases, depths) stay out.

### 3. The code wins over the docs

Where `docs/design.md` and the game disagree, the spec describes the game and `docs/design.md` is corrected in this change:

| Topic                     | `docs/design.md` says            | The game does (`config.js` / data)           |
| ------------------------- | -------------------------------- | -------------------------------------------- |
| Formation sway            | ±40 px                           | ±30 px (`FORMATION.swayX`)                   |
| Formation breathe         | ±6 %                             | ±5 % (`FORMATION.breathe`)                   |
| Queen core hit area       | hit radius 34 px                 | 48 × 48 px square, 70 px below centre (`BOSS.core.r` 24) |
| Wave 1 entry paths        | swoopL, swoopR                   | swoopL/swoopR, then cornerL/cornerR          |
| Entry group size          | groups of 4–8                    | 2–10 (wave 3 opens with 2 beetles; drone groups of 10) |
| Pop-ups (`JUICE` comment) | "divers, beetles, bonuses"       | kills worth ≥ 100 only; bonuses use banners  |

The last one is a code comment, not `docs/design.md`; it's fixed too (a comment edit, no behaviour change).

### 4. Checked against code and e2e

Each requirement was written from the code and then checked against the e2e spec that covers it. Scenarios that no e2e test exercises today are fine as specs (they describe what the code does), and are the natural targets for IS-45's unit tests: dive weighting, the wasp near-miss offset, the extra-life cap moving the next threshold, carrier chance per loop, HP per loop, and the phase-2 threshold.

### 5. CLAUDE.md keeps the code map, loses the rules

CLAUDE.md says to trim its architecture notes once IS-44 lands. The bullets keep what a developer needs to find their way in the code (scene names, registry keys, events, method names like `Game.gainLife`, `drop(kind, x, y)`, `Controls.onMenu`) and drop the player-facing rules and numbers now in the specs (spread levels, HP, phase threshold, start lives, extra-life thresholds, pop-up threshold). The line pointing at `openspec/specs/` loses its "IS-44 will…" note and says the specs are the source for behaviour.

## Risks / Trade-offs

- [A spec claims something subtly wrong] → each requirement was traced to a line of code; the apply step re-reads each spec against its sources and runs the full e2e suite, and the manual play check covers the scenarios that are easiest to see.
- [Specs and `docs/design.md` drift again] → `docs/design.md` stays the readable one-pager; its header will say the specs are the contract and changes go through OpenSpec.
- [Large change to review] → it's 11 new files of prose with no code; review per capability.

## Resolved questions

Decided by Gilbert on 2026-12-01, before apply:

- **The Queen's core area.** It is 48 px square, smaller than the 68 px circle `docs/design.md` described. The doc is corrected; the core stays as it is.
- **Extra-ship thresholds at the cap.** Crossing a threshold at 6 ships gives nothing, while a 1UP at 6 ships gives 2,000. This rule stays (`lives` spec, "Extra ships").
